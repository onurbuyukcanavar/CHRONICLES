import "server-only";
// Anthropic Claude bağdaştırıcısı — yalnızca sunucuda çalışır; API anahtarı istemciye asla gitmez.
// - Akış (streaming) + finalMessage(); düşünme her zaman açık (adaptive, varsayılan), effort: medium.
// - Sunucu tarafı ret yedeklemesi (fallbacks: "default") açık.
// - Sistem istemi ve araç dizisi oturum başında dondurulur; geçmiş birebir geri gönderilir.
import Anthropic from "@anthropic-ai/sdk";
import type { DmToolDef } from "./dm-tools";
import type { ContentBlock, ModelTurn, StoredMessage } from "./loop";

export const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";
const FALLBACK_BETA = "server-side-fallback-2026-07-01";
const MAX_TOKENS = 32000;

export class AiProviderError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

function toolParams(tools: DmToolDef[]): Anthropic.Beta.BetaTool[] {
  return tools.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.input_schema as Anthropic.Beta.BetaTool.InputSchema,
    strict: true,
    eager_input_streaming: true,
  }));
}

export function anthropicCaller(opts: { apiKey: string; model: string; system: string; tools: DmToolDef[]; signal?: AbortSignal }) {
  const client = new Anthropic({ apiKey: opts.apiKey });
  const tools = toolParams(opts.tools);
  const system: Anthropic.Beta.BetaTextBlockParam[] = [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }];

  return async function callModel(messages: StoredMessage[], onText: (delta: string) => void): Promise<ModelTurn> {
    let retries = 0;
    for (;;) {
      const stream = client.beta.messages.stream(
        {
          model: opts.model,
          max_tokens: MAX_TOKENS,
          system,
          tools,
          messages: messages as unknown as Anthropic.Beta.BetaMessageParam[],
          output_config: { effort: "medium" },
          betas: [FALLBACK_BETA],
          fallbacks: "default",
        },
        { signal: opts.signal },
      );
      stream.on("text", (delta) => onText(delta));
      try {
        const message = await stream.finalMessage();
        return { content: message.content as unknown as ContentBlock[], stopReason: message.stop_reason };
      } catch (err) {
        if (err instanceof Anthropic.APIError) throw toProviderError(err);
        // Ayrıştırılamayan araç girdisi veya kopan bağlantı: turu en fazla 2 kez yeniden gönder.
        if (retries++ >= 2) throw new AiProviderError("AI sağlayıcısına bağlantı koptu. Lütfen tekrar dene.");
      }
    }
  };
}

function toProviderError(err: InstanceType<typeof Anthropic.APIError>): AiProviderError {
  if (err instanceof Anthropic.AuthenticationError) return new AiProviderError("Anthropic API anahtarı geçersiz. Ayarlar'dan anahtarını kontrol et.", 401);
  if (err instanceof Anthropic.PermissionDeniedError) return new AiProviderError("Bu API anahtarının seçilen modele erişimi yok.", 403);
  if (err instanceof Anthropic.RateLimitError) return new AiProviderError("AI sağlayıcısı hız sınırına ulaşıldı. Biraz bekleyip tekrar dene.", 429);
  if (err instanceof Anthropic.BadRequestError) {
    console.error("[anthropic] 400", err.message);
    return new AiProviderError("AI isteği reddedildi (400). Ayrıntı sunucu günlüğünde.", 400);
  }
  console.error("[anthropic]", err.status, err.message);
  return new AiProviderError("AI sağlayıcısı şu anda yanıt vermiyor. Lütfen tekrar dene.", err.status);
}

/** Basit sıkıştırma: tüm dönemin özetini tek çağrıda üretir (araç çağırmadan). */
export async function anthropicSummarize(opts: { apiKey: string; model: string; system: string; tools: DmToolDef[]; history: StoredMessage[]; instruction: string }) {
  const call = anthropicCaller(opts);
  const messages: StoredMessage[] = [...opts.history, { role: "user", content: opts.instruction }];
  const turn = await call(messages, () => {});
  if (turn.stopReason === "refusal") throw new AiProviderError("Özet üretilemedi.");
  return turn.content
    .filter((b) => b.type === "text")
    .map((b) => b.text as string)
    .join("")
    .trim();
}
