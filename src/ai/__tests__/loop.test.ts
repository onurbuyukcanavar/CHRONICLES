import { describe, expect, it, vi } from "vitest";
import {
  buildRollResultMessage, PLACEHOLDER_ASSISTANT, runLoop, visibleText,
  type ContentBlock, type LoopDeps, type LoopEvent, type ModelTurn, type StoredMessage, type ToolOutcome,
} from "../loop";

function fakeDeps(turns: ModelTurn[], tool?: (name: string, input: unknown) => ToolOutcome) {
  const appended: StoredMessage[] = [];
  const events: LoopEvent[] = [];
  const calls: StoredMessage[][] = [];
  const deps: LoopDeps = {
    callModel: vi.fn(async (messages: StoredMessage[], onText: (d: string) => void) => {
      calls.push(messages.map((m) => ({ ...m })));
      const t = turns.shift();
      if (!t) throw new Error("beklenmeyen model çağrısı");
      for (const b of t.content) if (b.type === "text") onText(b.text as string);
      return t;
    }),
    append: vi.fn(async (m: StoredMessage) => {
      appended.push(m);
    }),
    executeTool: vi.fn(async (name: string, input: unknown): Promise<ToolOutcome> => (tool ? tool(name, input) : { content: `${name} ok` })),
    validateRoll: vi.fn(async () => null),
    emit: (e) => events.push(e),
  };
  return { deps, appended, events, calls };
}

const text = (t: string): ContentBlock => ({ type: "text", text: t });
const thinking: ContentBlock = { type: "thinking", thinking: "", signature: "sig-abc" };
const toolUse = (id: string, name: string, input: unknown): ContentBlock => ({ type: "tool_use", id, name, input });

describe("runLoop", () => {
  it("araçsız yanıtı ekler ve biter; düşünme blokları birebir saklanır", async () => {
    const content = [thinking, text("Rüzgâr uğulduyor. Ne yaparsın?")];
    const { deps, appended, events } = fakeDeps([{ content, stopReason: "end_turn" }]);
    const history: StoredMessage[] = [{ role: "user", content: "Etrafa bakarım" }];
    const r = await runLoop(history, deps);
    expect(r.status).toBe("done");
    expect(appended).toEqual([{ role: "assistant", content }]);
    expect(appended[0].content).toBe(content); // aynı nesne — değiştirilmedi
    expect(events).toEqual([{ type: "text", delta: "Rüzgâr uğulduyor. Ne yaparsın?" }]);
  });

  it("araçları yürütür, sonuçları tek kullanıcı mesajında döndürür ve devam eder", async () => {
    const { deps, appended, events } = fakeDeps(
      [
        { content: [text("Sahne değişiyor."), toolUse("t1", "set_scene", { title: "Mağara", location: "Kuzey", mood: "eerie", lighting: "dark", time_of_day: "night" }), toolUse("t2", "award_xp", { amount: 50, reason: "bulmaca" })], stopReason: "tool_use" },
        { content: [text("İçeri adım atıyorsun.")], stopReason: "end_turn" },
      ],
      (name) => ({ content: `${name} tamam`, events: [{ kind: "info", title: name }] }),
    );
    const r = await runLoop([{ role: "user", content: "Girerim" }], deps);
    expect(r.status).toBe("done");
    expect(appended[1]).toEqual({
      role: "user",
      content: [
        { type: "tool_result", tool_use_id: "t1", content: "set_scene tamam" },
        { type: "tool_result", tool_use_id: "t2", content: "award_xp tamam" },
      ],
    });
    expect(events.filter((e) => e.type === "event")).toHaveLength(2);
  });

  it("geçersiz araç girdisini çalıştırmaz, is_error ile modele bildirir", async () => {
    const { deps, appended } = fakeDeps([
      { content: [toolUse("t1", "change_gold", { gp: 99999, reason: "hile" })], stopReason: "tool_use" },
      { content: [text("Tamam.")], stopReason: "end_turn" },
    ]);
    await runLoop([{ role: "user", content: "x" }], deps);
    expect(deps.executeTool).not.toHaveBeenCalled();
    const results = appended[1].content as ContentBlock[];
    expect(results[0]).toMatchObject({ type: "tool_result", tool_use_id: "t1", is_error: true });
    expect(results[0].content as string).toMatch(/INVALID_INPUT/);
  });

  it("bilinmeyen aracı reddeder", async () => {
    const { deps, appended } = fakeDeps([
      { content: [toolUse("t1", "drop_tables", {})], stopReason: "tool_use" },
      { content: [text("…")], stopReason: "end_turn" },
    ]);
    await runLoop([{ role: "user", content: "x" }], deps);
    expect((appended[1].content as ContentBlock[])[0]).toMatchObject({ is_error: true });
  });

  it("request_roll döngüyü durdurur; diğer araçların sonuçları bekletilir", async () => {
    const { deps, appended } = fakeDeps(
      [
        {
          content: [
            text("Kapı kilitli."),
            toolUse("t1", "set_scene", { title: "Kapı", location: "Kule", mood: "tense", lighting: "dim", time_of_day: "night" }),
            toolUse("t2", "request_roll", { kind: "check", skill: "sleightOfHand", dc: 15, reason: "Kilidi aç" }),
            toolUse("t3", "request_roll", { kind: "check", skill: "perception", dc: 10, reason: "dinle" }),
          ],
          stopReason: "tool_use",
        },
      ],
    );
    const r = await runLoop([{ role: "user", content: "Kilidi açarım" }], deps);
    expect(r.status).toBe("awaiting_roll");
    if (r.status !== "awaiting_roll") return;
    expect(r.pending.toolUseId).toBe("t2");
    expect(r.pending.order).toEqual(["t1", "t2", "t3"]);
    expect(r.pending.results.map((x) => x.tool_use_id)).toEqual(["t1", "t3"]);
    expect(r.pending.results[1].is_error).toBe(true); // ikinci zar isteği reddedildi
    expect(appended).toHaveLength(1); // yalnızca asistan mesajı; sonuçlar zar atılınca gönderilecek

    const msg = buildRollResultMessage(r.pending, { tool_use_id: "t2", content: "d20=17 → BAŞARILI" });
    expect((msg.content as ContentBlock[]).map((b) => b.tool_use_id)).toEqual(["t1", "t2", "t3"]);
  });

  it("geçersiz zar isteği döngüyü durdurmaz; hata modele döner", async () => {
    const { deps, appended } = fakeDeps([
      { content: [toolUse("t1", "request_roll", { kind: "attack", weapon: "Lazer", target_id: "x", reason: "ateş" })], stopReason: "tool_use" },
      { content: [text("Elinde öyle bir silah yok.")], stopReason: "end_turn" },
    ]);
    deps.validateRoll = vi.fn(async () => "Kuşanılmış silah bulunamadı");
    const r = await runLoop([{ role: "user", content: "x" }], deps);
    expect(r.status).toBe("done");
    expect((appended[1].content as ContentBlock[])[0]).toMatchObject({ is_error: true, content: "Kuşanılmış silah bulunamadı" });
  });

  it("refusal: araçlar çalışmaz, geçmiş bir asistan notuyla kapanır", async () => {
    const { deps, appended, events } = fakeDeps([{ content: [toolUse("t1", "award_xp", { amount: 10, reason: "x" })], stopReason: "refusal" }]);
    const r = await runLoop([{ role: "user", content: "x" }], deps);
    expect(r.status).toBe("refused");
    expect(deps.executeTool).not.toHaveBeenCalled();
    expect(appended).toEqual([{ role: "assistant", content: [text(PLACEHOLDER_ASSISTANT)] }]);
    expect(events.some((e) => e.type === "notice")).toBe(true);
  });

  it("max_tokens + tool_use: kesik girdi çalıştırılmaz", async () => {
    const { deps } = fakeDeps([{ content: [toolUse("t1", "change_gold", { gp: 10, reason: "ödül" })], stopReason: "max_tokens" }]);
    const r = await runLoop([{ role: "user", content: "x" }], deps);
    expect(r).toEqual({ status: "aborted", reason: "max_tokens" });
    expect(deps.executeTool).not.toHaveBeenCalled();
  });

  it("pause_turn: içeriği ekler ve aynı geçmişle yeniden gönderir", async () => {
    const { deps, calls } = fakeDeps([
      { content: [text("Bir saniye…")], stopReason: "pause_turn" },
      { content: [text(" Devam.")], stopReason: "end_turn" },
    ]);
    const r = await runLoop([{ role: "user", content: "x" }], deps);
    expect(r.status).toBe("done");
    expect(calls[1]).toHaveLength(2);
    expect(calls[1][1].role).toBe("assistant");
  });

  it("model hatasında geçmişi kapatır ve hatayı iletir", async () => {
    const { deps, appended } = fakeDeps([]);
    deps.callModel = vi.fn(async () => {
      throw new Error("ağ hatası");
    });
    await expect(runLoop([{ role: "user", content: "x" }], deps)).rejects.toThrow("ağ hatası");
    expect(appended).toEqual([{ role: "assistant", content: [text(PLACEHOLDER_ASSISTANT)] }]);
  });

  it("adım sınırına ulaşınca durur", async () => {
    const turns = Array.from({ length: 3 }, (_, i) => ({ content: [toolUse(`t${i}`, "next_turn", {})], stopReason: "tool_use" }));
    const { deps } = fakeDeps(turns);
    const r = await runLoop([{ role: "user", content: "x" }], deps, 3);
    expect(r).toEqual({ status: "aborted", reason: "max_calls" });
  });

  it("geçmiş yalnızca eklenir: önceki mesajlar değişmez", async () => {
    const history: StoredMessage[] = [
      { role: "user", content: "a" },
      { role: "system", content: "durum" },
    ];
    const snapshot = JSON.stringify(history);
    const { deps, calls } = fakeDeps([
      { content: [toolUse("t1", "next_turn", {})], stopReason: "tool_use" },
      { content: [text("b")], stopReason: "end_turn" },
    ]);
    await runLoop(history, deps);
    expect(JSON.stringify(history.slice(0, 2))).toBe(snapshot);
    expect(JSON.stringify(calls[1].slice(0, 2))).toBe(snapshot);
  });
});

describe("visibleText", () => {
  it("yalnızca text bloklarını gösterir (düşünme ve araçlar gizli)", () => {
    expect(visibleText([thinking, text("Merhaba "), toolUse("t", "x", {}), text("yolcu.")])).toBe("Merhaba yolcu.");
  });
});
