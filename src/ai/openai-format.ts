// OpenAI Chat Completions biçim dönüştürücüleri — saf fonksiyonlar (test edilebilir).
// Saklanan geçmiş Anthropic içerik-blok biçimindedir; OpenAI'a giderken chat mesajlarına çevrilir.
import type { DmToolDef } from "./dm-tools";
import type { ContentBlock, ModelTurn, StoredMessage } from "./loop";

export interface OpenAiToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

export type OpenAiMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: OpenAiToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

/** Akıştaki bir `data:` satırının ilgili kısmı */
export interface OpenAiChunk {
  choices?: {
    delta?: {
      content?: string | null;
      refusal?: string | null;
      tool_calls?: { index: number; id?: string; function?: { name?: string; arguments?: string } }[];
    };
    finish_reason?: string | null;
  }[];
  error?: { message?: string };
}

export function toOpenAiTools(tools: DmToolDef[]) {
  return tools.map((t) => ({ type: "function" as const, function: { name: t.name, description: t.description, parameters: t.input_schema } }));
}

function textOf(blocks: ContentBlock[]) {
  return blocks
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text as string)
    .join("\n\n");
}

/**
 * Saklanan geçmişi OpenAI mesajlarına çevirir.
 * - Düşünme blokları atılır; asistan araç çağrıları `tool_calls` olur (argümanlar JSON metni).
 * - tool_result blokları `role: "tool"` mesajlarına dönüşür; yalnızca daha önce istenmiş çağrı kimlikleri
 *   gönderilir (OpenAI eşleşmeyen tool_call_id'yi reddeder).
 */
export function toOpenAiMessages(system: string, history: StoredMessage[]): OpenAiMessage[] {
  const out: OpenAiMessage[] = [{ role: "system", content: system }];
  const pending = new Set<string>();
  for (const m of history) {
    if (typeof m.content === "string") {
      out.push({ role: m.role, content: m.content } as OpenAiMessage);
      continue;
    }
    if (m.role === "assistant") {
      const calls = m.content.filter((b) => b.type === "tool_use") as (ContentBlock & { id: string; name: string; input: unknown })[];
      for (const c of calls) pending.add(c.id);
      const text = textOf(m.content);
      out.push({
        role: "assistant",
        content: text || null,
        ...(calls.length ? { tool_calls: calls.map((c) => ({ id: c.id, type: "function" as const, function: { name: c.name, arguments: JSON.stringify(c.input ?? {}) } })) } : {}),
      });
      continue;
    }
    for (const r of m.content.filter((b) => b.type === "tool_result")) {
      const id = r.tool_use_id as string;
      if (!pending.delete(id)) continue;
      const body = typeof r.content === "string" ? r.content : JSON.stringify(r.content);
      out.push({ role: "tool", tool_call_id: id, content: r.is_error ? `HATA: ${body}` : body });
    }
    const text = textOf(m.content);
    if (text) out.push({ role: m.role, content: text } as OpenAiMessage);
  }
  return out;
}

/** SSE parçalarını toplayan durumlu birleştirici. `push` her parçada metin deltasını döndürür. */
export function createOpenAiAccumulator() {
  let text = "";
  let refusal = "";
  const calls = new Map<number, { id: string; name: string; args: string }>();
  let finish: string | null = null;
  return {
    push(chunk: OpenAiChunk): string {
      if (chunk.error) throw new Error(chunk.error.message ?? "OpenAI hatası");
      let delta = "";
      for (const c of chunk.choices ?? []) {
        if (c.delta?.content) delta += c.delta.content;
        if (c.delta?.refusal) refusal += c.delta.refusal;
        for (const tc of c.delta?.tool_calls ?? []) {
          const cur = calls.get(tc.index) ?? { id: "", name: "", args: "" };
          if (tc.id) cur.id = tc.id;
          if (tc.function?.name) cur.name += tc.function.name;
          if (tc.function?.arguments) cur.args += tc.function.arguments;
          calls.set(tc.index, cur);
        }
        if (c.finish_reason) finish = c.finish_reason;
      }
      text += delta;
      return delta;
    },
    finish(): ModelTurn {
      const content: ContentBlock[] = [];
      if (refusal && !text.trim()) return { content: [{ type: "text", text: refusal }], stopReason: "refusal" };
      if (text.trim()) content.push({ type: "text", text });
      const ordered = [...calls.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
      for (const c of ordered) {
        let input: unknown;
        try {
          input = c.args ? JSON.parse(c.args) : {};
        } catch {
          input = { __raw: c.args };
        }
        content.push({ type: "tool_use", id: c.id || `call_${content.length}`, name: c.name, input });
      }
      const stopReason =
        finish === "length" ? "max_tokens" : finish === "content_filter" ? "refusal" : ordered.length ? "tool_use" : "end_turn";
      return { content, stopReason };
    },
  };
}

/** Bir SSE metin parçasını satırlara böler; tamamlanmamış son satırı geri verir. */
export function splitSse(buffer: string): { events: string[]; rest: string } {
  const lines = buffer.split("\n");
  const rest = lines.pop() ?? "";
  const events = lines
    .map((l) => l.trim())
    .filter((l) => l.startsWith("data:"))
    .map((l) => l.slice(5).trim())
    .filter((d) => d && d !== "[DONE]");
  return { events, rest };
}
