// AI DM tur döngüsü — sağlayıcıdan ve veritabanından bağımsız (bağımlılıklar enjekte edilir, test edilebilir).
//
// Kurallar:
// - Geçmiş yalnızca eklenir (append-only); model yanıtının içerik blokları (düşünme dahil) birebir saklanır.
// - Her araç girdisi Zod ile doğrulanır; geçersiz girdi `is_error` araç sonucu olarak modele döner.
// - stop_reason: refusal → o turun araçları çalıştırılmaz; max_tokens + tool_use → tur iptal; pause_turn → yeniden gönder.
// - request_roll döngüyü durdurur: oyuncu zar atana kadar bekleyen araç sonuçları saklanır.
import { isDmTool, parseToolInput, PAUSING_TOOLS, type DmToolName } from "./dm-tools";

export type ContentBlock = { type: string; [key: string]: unknown };

export interface StoredMessage {
  role: "user" | "assistant" | "system";
  content: string | ContentBlock[];
}

export interface ModelTurn {
  content: ContentBlock[];
  stopReason: string | null;
}

/** Oyuncu arayüzüne giden, gizli bilgi içermeyen olay. */
export interface PublicEvent {
  kind: "roll" | "damage" | "heal" | "combat" | "condition" | "xp" | "item" | "gold" | "rest" | "journal" | "scene" | "spell" | "info";
  title: string;
  detail?: string;
  tone?: "good" | "bad" | "neutral";
}

export interface ToolOutcome {
  /** Modele dönen metin (DM'e özel, ham sayılar içerebilir; istemciye gönderilmez). */
  content: string;
  isError?: boolean;
  events?: PublicEvent[];
}

export interface PendingToolResult {
  tool_use_id: string;
  content: string;
  is_error?: boolean;
}

export interface PendingRoll {
  toolUseId: string;
  input: unknown;
  /** Aynı asistan mesajındaki tüm tool_use kimlikleri — sonuçlar bu sırayla gönderilir. */
  order: string[];
  results: PendingToolResult[];
}

export type LoopEvent =
  | { type: "text"; delta: string }
  | { type: "event"; event: PublicEvent }
  | { type: "notice"; message: string };

export interface LoopDeps {
  callModel(messages: StoredMessage[], onText: (delta: string) => void): Promise<ModelTurn>;
  append(message: StoredMessage): Promise<void>;
  executeTool(name: DmToolName, input: unknown): Promise<ToolOutcome>;
  /** request_roll girdisini atmadan doğrular; hata metni döndürürse araç hatası olarak modele gider. */
  validateRoll(input: unknown): Promise<string | null>;
  emit(event: LoopEvent): void;
}

export type LoopResult =
  | { status: "done" }
  | { status: "awaiting_roll"; pending: PendingRoll }
  | { status: "refused" }
  | { status: "aborted"; reason: string };

export const MAX_MODEL_CALLS_PER_ACTION = 14;

/**
 * Geçmişin her zaman bir asistan mesajıyla bitmesi gerekir (bir sonraki oyuncu mesajı + sistem durum mesajı
 * ardışık rol kurallarını bozmasın). Reddedilen/kesilen turun kısmi içeriği saklanmaz; yerine düz bir not yazılır.
 */
export const PLACEHOLDER_ASSISTANT = "(Anlatıcı bir an sessiz kaldı.)";

async function closeWithPlaceholder(history: StoredMessage[], deps: LoopDeps) {
  const msg: StoredMessage = { role: "assistant", content: [{ type: "text", text: PLACEHOLDER_ASSISTANT }] };
  await deps.append(msg);
  history.push(msg);
}

export async function runLoop(history: StoredMessage[], deps: LoopDeps, maxCalls = MAX_MODEL_CALLS_PER_ACTION): Promise<LoopResult> {
  for (let call = 0; call < maxCalls; call++) {
    let turn: ModelTurn;
    try {
      turn = await deps.callModel(history, (delta) => deps.emit({ type: "text", delta }));
    } catch (e) {
      await closeWithPlaceholder(history, deps);
      throw e;
    }

    if (turn.stopReason === "refusal") {
      // Reddedilen turun araçları asla çalıştırılmaz.
      await closeWithPlaceholder(history, deps);
      deps.emit({ type: "notice", message: "Anlatıcı bu isteği sürdüremedi. Eylemini farklı biçimde ifade etmeyi dene." });
      return { status: "refused" };
    }

    const toolUses = turn.content.filter((b) => b.type === "tool_use") as (ContentBlock & { id: string; name: string; input: unknown })[];

    if (turn.stopReason === "max_tokens" && toolUses.length) {
      await closeWithPlaceholder(history, deps);
      deps.emit({ type: "notice", message: "Yanıt yarıda kesildi; mekanik işlem uygulanmadı. Lütfen tekrar dene." });
      return { status: "aborted", reason: "max_tokens" };
    }

    if (!turn.content.length) {
      await closeWithPlaceholder(history, deps);
      return { status: "done" };
    }
    const assistant: StoredMessage = { role: "assistant", content: turn.content };
    await deps.append(assistant);
    history.push(assistant);

    if (turn.stopReason === "pause_turn") continue;
    if (!toolUses.length) return { status: "done" };

    const results: PendingToolResult[] = [];
    let pending: PendingRoll | null = null;

    for (const tu of toolUses) {
      if (!isDmTool(tu.name)) {
        results.push({ tool_use_id: tu.id, content: `Bilinmeyen araç: ${tu.name}`, is_error: true });
        continue;
      }
      const parsed = parseToolInput(tu.name, tu.input);
      if (!parsed.ok) {
        results.push({ tool_use_id: tu.id, content: `INVALID_INPUT: ${parsed.error}`, is_error: true });
        continue;
      }
      if (PAUSING_TOOLS.has(tu.name)) {
        if (pending) {
          results.push({ tool_use_id: tu.id, content: "Aynı anda yalnızca bir zar isteyebilirsin. Önceki atışın sonucunu bekle.", is_error: true });
          continue;
        }
        const problem = await deps.validateRoll(parsed.value);
        if (problem) {
          results.push({ tool_use_id: tu.id, content: problem, is_error: true });
          continue;
        }
        pending = { toolUseId: tu.id, input: parsed.value, order: toolUses.map((t) => t.id), results: [] };
        continue;
      }
      try {
        const out = await deps.executeTool(tu.name, parsed.value);
        for (const ev of out.events ?? []) deps.emit({ type: "event", event: ev });
        results.push({ tool_use_id: tu.id, content: out.content, ...(out.isError ? { is_error: true } : {}) });
      } catch (e) {
        results.push({ tool_use_id: tu.id, content: `Motor hatası: ${(e as Error).message}`, is_error: true });
      }
    }

    if (pending) {
      pending.results = results;
      return { status: "awaiting_roll", pending };
    }

    const user: StoredMessage = { role: "user", content: results.map(toToolResultBlock) };
    await deps.append(user);
    history.push(user);
  }
  await closeWithPlaceholder(history, deps);
  deps.emit({ type: "notice", message: "Anlatıcı bu eylem için çok fazla adım attı; tur burada durduruldu." });
  return { status: "aborted", reason: "max_calls" };
}

export function toToolResultBlock(r: PendingToolResult): ContentBlock {
  return { type: "tool_result", tool_use_id: r.tool_use_id, content: r.content, ...(r.is_error ? { is_error: true } : {}) };
}

/** Oyuncu zarı attıktan sonra: bekleyen tüm araç sonuçlarını asistan mesajındaki sırayla tek kullanıcı mesajında birleştirir. */
export function buildRollResultMessage(pending: PendingRoll, rollOutcome: PendingToolResult): StoredMessage {
  const all = [...pending.results, rollOutcome];
  const ordered = pending.order.map((id) => all.find((r) => r.tool_use_id === id)).filter((r): r is PendingToolResult => !!r);
  return { role: "user", content: ordered.map(toToolResultBlock) };
}

/** Oyuncuya gösterilecek metin: yalnızca asistanın text blokları (düşünme ve araç blokları sunucuda kalır). */
export function visibleText(content: StoredMessage["content"]): string {
  if (typeof content === "string") return content;
  return content
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text as string)
    .join("");
}

/** Sıkıştırma tetikleyicisi: dönemdeki kabaca karakter hacmi (≈ token × 4). */
export function historyWeight(messages: StoredMessage[]): number {
  return messages.reduce((s, m) => s + (typeof m.content === "string" ? m.content.length : JSON.stringify(m.content).length), 0);
}

export const COMPACTION_THRESHOLD_CHARS = 240_000;
