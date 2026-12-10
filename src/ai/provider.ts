import "server-only";
// Sağlayıcıdan bağımsız model çağırıcı fabrikası ve özetleme.
import { anthropicCaller } from "./anthropic";
import type { DmToolDef } from "./dm-tools";
import { COMPACTION_THRESHOLD_CHARS, type ModelTurn, type StoredMessage } from "./loop";
import { ollamaCaller } from "./ollama";
import { openAiCaller } from "./openai";
import { AiProviderError } from "./provider-error";
import type { ProviderId } from "./types";

export type CallModel = (messages: StoredMessage[], onText: (delta: string) => void) => Promise<ModelTurn>;

export function makeCaller(opts: { provider: ProviderId; apiKey: string; model: string; system: string; tools: DmToolDef[] }): CallModel {
  switch (opts.provider) {
    case "anthropic":
      return anthropicCaller(opts);
    case "ollama":
      return ollamaCaller(opts);
    case "openai":
      return openAiCaller(opts);
    default:
      throw new AiProviderError("Bu sağlayıcı için AI DM bağdaştırıcısı yok.");
  }
}

/** Yerel modellerin bağlam penceresi küçüktür; geçmiş daha erken özetlenir. */
export function compactionThreshold(provider: ProviderId) {
  return provider === "ollama" ? 40_000 : COMPACTION_THRESHOLD_CHARS;
}

/** Geçmişin özetini tek çağrıda üretir (araç kullanmadan istenir; gelen araç blokları yok sayılır). */
export async function summarize(call: CallModel, history: StoredMessage[], instruction: string) {
  const turn = await call([...history, { role: "user", content: instruction }], () => {});
  if (turn.stopReason === "refusal") throw new AiProviderError("Özet üretilemedi.");
  const text = turn.content
    .filter((b) => b.type === "text")
    .map((b) => b.text as string)
    .join("")
    .trim();
  if (!text) throw new AiProviderError("Özet üretilemedi.");
  return text;
}
