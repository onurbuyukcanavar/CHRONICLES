import "server-only";
// Yerel model bağdaştırıcısı (Ollama, https://ollama.com). Anahtar gerekmez.
// Güvenlik: sunucu adresi yalnızca ortam değişkeninden (OLLAMA_BASE_URL) gelir; kullanıcı adres giremez (SSRF önlemi).
import { randomUUID } from "node:crypto";
import type { DmToolDef } from "./dm-tools";
import type { ModelTurn, StoredMessage } from "./loop";
import { AiProviderError } from "./provider-error";
import { createOllamaAccumulator, isThinkingOnly, thinkSetting, toOllamaMessages, toOllamaTools, type OllamaChunk, type OllamaShow } from "./ollama-format";

export function ollamaBaseUrl() {
  return (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/+$/, "");
}

const NUM_CTX = Number(process.env.OLLAMA_NUM_CTX) || 16384;
/** Açılıp kapatılabilen düşünme varsayılan olarak kapalıdır (bkz. thinkSetting); OLLAMA_THINK=1 açar. */
export const OLLAMA_THINK = process.env.OLLAMA_THINK === "1";

const showCache = new Map<string, OllamaShow | null>();
/** Model yetenekleri (/api/show) — model başına bir kez sorulur. */
export async function showOllamaModel(model: string): Promise<OllamaShow | null> {
  if (showCache.has(model)) return showCache.get(model)!;
  try {
    const res = await fetch(`${ollamaBaseUrl()}/api/show`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model }), cache: "no-store", signal: AbortSignal.timeout(5000) });
    const show = res.ok ? ((await res.json()) as OllamaShow) : null;
    if (show) showCache.set(model, { capabilities: show.capabilities, model_info: show.model_info });
    return show;
  } catch {
    return null;
  }
}

export async function listOllamaModels(): Promise<{ id: string; label: string; tools: boolean; slow: boolean }[] | null> {
  try {
    const res = await fetch(`${ollamaBaseUrl()}/api/tags`, { cache: "no-store", signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    const data = (await res.json()) as { models?: { name: string; details?: { parameter_size?: string } }[] };
    return await Promise.all(
      (data.models ?? []).map(async (m) => {
        const show = await showOllamaModel(m.name);
        const slow = isThinkingOnly(m.name, show);
        const tools = !show?.capabilities || show.capabilities.includes("tools");
        const base = m.details?.parameter_size ? `${m.name} (${m.details.parameter_size})` : m.name;
        return { id: m.name, label: `${base}${!tools ? " — araç desteklemiyor" : slow ? " — her yanıtta düşünür, yavaş" : ""}`, tools, slow };
      }),
    );
  } catch {
    return null;
  }
}

export function ollamaCaller(opts: { model: string; system: string; tools: DmToolDef[]; signal?: AbortSignal }) {
  const tools = opts.tools.length ? toOllamaTools(opts.tools) : undefined;
  return async function callModel(messages: StoredMessage[], onText: (delta: string) => void): Promise<ModelTurn> {
    const send = (think: boolean | undefined) =>
      fetch(`${ollamaBaseUrl()}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: opts.model,
          messages: toOllamaMessages(opts.system, messages),
          ...(tools ? { tools } : {}),
          ...(think === undefined ? {} : { think }),
          stream: true,
          options: { num_ctx: NUM_CTX },
        }),
        signal: opts.signal,
      });
    let res: Response;
    try {
      res = await send(thinkSetting(opts.model, await showOllamaModel(opts.model), OLLAMA_THINK));
      // Düşünmeyi desteklemeyen modeller "think" alanını reddedebilir: alansız bir kez yeniden dene
      if (res.status === 400) {
        const body = await res.clone().text().catch(() => "");
        if (/think/i.test(body)) res = await send(undefined);
      }
    } catch {
      throw new AiProviderError("Yerel modele (Ollama) ulaşılamadı. Ollama'nın çalıştığından emin ol.");
    }
    if (res.status === 404) throw new AiProviderError(`Ollama'da "${opts.model}" modeli bulunamadı. Ayarlar'dan yüklü bir model seç.`, 404);
    if (!res.ok || !res.body) {
      const body = await res.text().catch(() => "");
      if (/does not support tools/i.test(body)) throw new AiProviderError(`"${opts.model}" araç çağırmayı desteklemiyor. Araç destekli bir model seç (ör. qwen3, llama3.1).`, 400);
      console.error("[ollama]", res.status, body.slice(0, 300));
      throw new AiProviderError("Yerel model isteği başarısız oldu. Ayrıntı sunucu günlüğünde.", res.status);
    }

    const acc = createOllamaAccumulator(() => `toolu_ol_${randomUUID().replace(/-/g, "").slice(0, 20)}`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          const delta = acc.push(JSON.parse(line) as OllamaChunk);
          if (delta) onText(delta);
        }
      }
      if (buf.trim()) {
        const delta = acc.push(JSON.parse(buf) as OllamaChunk);
        if (delta) onText(delta);
      }
    } catch (e) {
      console.error("[ollama] stream", (e as Error).message);
      throw new AiProviderError("Yerel modelin yanıtı yarıda kesildi. Lütfen tekrar dene.");
    }
    return acc.finish();
  };
}
