import "server-only";
// OpenAI bağdaştırıcısı (Chat Completions, akış + araç çağrısı). Yalnızca sunucuda çalışır; anahtar istemciye gitmez.
// Bağımlılık eklememek için doğrudan HTTP kullanılır (Ollama bağdaştırıcısıyla aynı yapı).
// Güvenlik: adres yalnızca ortam değişkeninden (OPENAI_BASE_URL) gelir; kullanıcı adres giremez (SSRF önlemi).
import type { DmToolDef } from "./dm-tools";
import type { ModelTurn, StoredMessage } from "./loop";
import { createOpenAiAccumulator, splitSse, toOpenAiMessages, toOpenAiTools, type OpenAiChunk } from "./openai-format";
import { AiProviderError } from "./provider-error";

const MAX_COMPLETION_TOKENS = 16000;
const MAX_RETRIES = 2;

export function openAiBaseUrl() {
  return (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
}

function errorFor(status: number, body: string, model: string): AiProviderError {
  if (status === 401 || status === 403) return new AiProviderError("OpenAI anahtarı geçersiz ya da yetkisiz. Ayarlar'dan anahtarı kontrol et.", status);
  if (status === 404 || /model_not_found/.test(body)) return new AiProviderError(`OpenAI'da "${model}" modeline erişilemiyor. Ayarlar'dan başka bir model seç.`, 404);
  if (status === 429) {
    if (/insufficient_quota/.test(body)) return new AiProviderError("OpenAI hesabının kotası dolmuş.", 429);
    return new AiProviderError("OpenAI istek sınırına ulaşıldı. Biraz sonra tekrar dene.", 429);
  }
  console.error("[openai]", status, body.slice(0, 300));
  return new AiProviderError("OpenAI isteği başarısız oldu. Ayrıntı sunucu günlüğünde.", status);
}

export function openAiCaller(opts: { apiKey: string; model: string; system: string; tools: DmToolDef[]; signal?: AbortSignal }) {
  const tools = opts.tools.length ? toOpenAiTools(opts.tools) : undefined;
  return async function callModel(messages: StoredMessage[], onText: (delta: string) => void): Promise<ModelTurn> {
    let res: Response | null = null;
    for (let attempt = 0; ; attempt++) {
      try {
        res = await fetch(`${openAiBaseUrl()}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${opts.apiKey}` },
          body: JSON.stringify({
            model: opts.model,
            messages: toOpenAiMessages(opts.system, messages),
            ...(tools ? { tools, parallel_tool_calls: true } : {}),
            stream: true,
            max_completion_tokens: MAX_COMPLETION_TOKENS,
          }),
          signal: opts.signal,
        });
      } catch {
        throw new AiProviderError("OpenAI'a ulaşılamadı. Bağlantını kontrol et.");
      }
      // Geçici sunucu hataları ve sınır aşımında kısa bekleyip yeniden dene (kota hatası hariç)
      if ((res.status === 429 || res.status >= 500) && attempt < MAX_RETRIES) {
        const body = await res.text().catch(() => "");
        if (/insufficient_quota/.test(body)) throw errorFor(429, body, opts.model);
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        continue;
      }
      break;
    }
    if (!res.ok || !res.body) throw errorFor(res.status, await res.text().catch(() => ""), opts.model);

    const acc = createOpenAiAccumulator();
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const { events, rest } = splitSse(buf);
        buf = rest;
        for (const ev of events) {
          const delta = acc.push(JSON.parse(ev) as OpenAiChunk);
          if (delta) onText(delta);
        }
      }
      for (const ev of splitSse(buf + "\n").events) {
        const delta = acc.push(JSON.parse(ev) as OpenAiChunk);
        if (delta) onText(delta);
      }
    } catch (e) {
      console.error("[openai] stream", (e as Error).message);
      throw new AiProviderError("OpenAI yanıtı yarıda kesildi. Lütfen tekrar dene.");
    }
    return acc.finish();
  };
}
