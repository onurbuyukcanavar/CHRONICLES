// Ollama /api/chat biçim dönüştürücüleri — saf fonksiyonlar (test edilebilir).
// Saklanan geçmiş Anthropic içerik-blok biçimindedir; Ollama'ya giderken OpenAI benzeri mesajlara çevrilir.
import type { DmToolDef } from "./dm-tools";
import type { ContentBlock, ModelTurn, StoredMessage } from "./loop";

export interface OllamaToolCall {
  function: { name: string; arguments: Record<string, unknown> | string };
}

export interface OllamaMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: OllamaToolCall[];
  tool_name?: string;
}

export interface OllamaChunk {
  message?: { role?: string; content?: string; thinking?: string; tool_calls?: OllamaToolCall[] };
  done?: boolean;
  done_reason?: string;
  error?: string;
}

export function toOllamaTools(tools: DmToolDef[]) {
  return tools.map((t) => ({ type: "function" as const, function: { name: t.name, description: t.description, parameters: t.input_schema } }));
}

function textOf(blocks: ContentBlock[]) {
  return blocks
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text as string)
    .join("\n\n");
}

/**
 * Saklanan geçmişi Ollama mesajlarına çevirir.
 * - Düşünme blokları atılır; asistan araç çağrıları `tool_calls` olur.
 * - tool_result blokları `role: "tool"` mesajlarına dönüşür (çağrı sırasıyla, araç adıyla).
 */
export function toOllamaMessages(system: string, history: StoredMessage[]): OllamaMessage[] {
  const out: OllamaMessage[] = [{ role: "system", content: system }];
  const toolNames = new Map<string, string>();
  for (const m of history) {
    if (typeof m.content === "string") {
      out.push({ role: m.role, content: m.content });
      continue;
    }
    if (m.role === "assistant") {
      const calls = m.content.filter((b) => b.type === "tool_use") as (ContentBlock & { id: string; name: string; input: unknown })[];
      for (const c of calls) toolNames.set(c.id, c.name);
      out.push({
        role: "assistant",
        content: textOf(m.content),
        ...(calls.length ? { tool_calls: calls.map((c) => ({ function: { name: c.name, arguments: (c.input ?? {}) as Record<string, unknown> } })) } : {}),
      });
      continue;
    }
    const results = m.content.filter((b) => b.type === "tool_result");
    for (const r of results) {
      const name = toolNames.get(r.tool_use_id as string);
      const body = typeof r.content === "string" ? r.content : JSON.stringify(r.content);
      out.push({ role: "tool", content: r.is_error ? `HATA: ${body}` : body, ...(name ? { tool_name: name } : {}) });
    }
    const text = textOf(m.content);
    if (text) out.push({ role: m.role, content: text });
  }
  return out;
}

/** Akış parçalarını toplayan durumlu birleştirici. `push` her parçada metin deltasını döndürür. */
export function createOllamaAccumulator(newId: () => string) {
  let text = "";
  const calls: { id: string; name: string; input: unknown }[] = [];
  let doneReason: string | null = null;
  return {
    push(chunk: OllamaChunk): string {
      if (chunk.error) throw new Error(chunk.error);
      const delta = chunk.message?.content ?? "";
      text += delta;
      for (const tc of chunk.message?.tool_calls ?? []) {
        let args: unknown = tc.function.arguments;
        if (typeof args === "string") {
          try {
            args = JSON.parse(args);
          } catch {
            args = { __raw: args };
          }
        }
        calls.push({ id: newId(), name: tc.function.name, input: args ?? {} });
      }
      if (chunk.done) doneReason = chunk.done_reason ?? "stop";
      return delta;
    },
    finish(): ModelTurn {
      const content: ContentBlock[] = [];
      if (text.trim()) content.push({ type: "text", text });
      for (const c of calls) content.push({ type: "tool_use", id: c.id, name: c.name, input: c.input });
      const stopReason = doneReason === "length" ? "max_tokens" : calls.length ? "tool_use" : "end_turn";
      return { content, stopReason };
    },
  };
}

/** /api/show yanıtının kullanılan kısmı */
export interface OllamaShow {
  capabilities?: string[];
  model_info?: Record<string, unknown>;
}

/**
 * Yalnızca düşünen ince ayarlar (ör. Qwen3 "Thinking-2507"): düşünme kapatılamaz; kapatılmaya çalışılırsa akıl yürütme
 * düz metne (oyuncuya giden anlatıma) karışır.
 */
export function isThinkingOnly(model: string, show: OllamaShow | null): boolean {
  const info = show?.model_info ?? {};
  const names = [model, info["general.finetune"], info["general.name"], info["general.basename"]].filter((x): x is string => typeof x === "string");
  return names.some((n) => /thinking/i.test(n));
}

/**
 * İstekte gönderilecek `think` değeri.
 * - Düşünme yeteneği yoksa alan gönderilmez.
 * - Yalnızca düşünen modellerde true: akıl yürütme ayrı alanda kalır ve oyuncuya gösterilmez.
 * - Açılıp kapatılabilen modellerde varsayılan false (yerel donanımda yanıtı dakikalarca geciktirir); OLLAMA_THINK=1 açar.
 */
export function thinkSetting(model: string, show: OllamaShow | null, forceThink: boolean): boolean | undefined {
  if (!show?.capabilities?.includes("thinking")) return undefined;
  if (forceThink || isThinkingOnly(model, show)) return true;
  return false;
}
