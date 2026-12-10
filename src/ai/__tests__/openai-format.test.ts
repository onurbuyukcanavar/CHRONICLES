import { describe, expect, it } from "vitest";
import { DM_TOOLS } from "../dm-tools";
import type { StoredMessage } from "../loop";
import { createOpenAiAccumulator, splitSse, toOpenAiMessages, toOpenAiTools } from "../openai-format";

describe("toOpenAiMessages", () => {
  it("sistem istemini başa koyar, düşünmeyi atar, araç çağrılarını ve sonuçlarını kimlikle eşler", () => {
    const history: StoredMessage[] = [
      { role: "user", content: "Kapıyı açıyorum" },
      { role: "system", content: "[DURUM] HP 10/10" },
      {
        role: "assistant",
        content: [
          { type: "thinking", thinking: "gizli", signature: "x" },
          { type: "text", text: "Kapı gıcırdıyor." },
          { type: "tool_use", id: "t1", name: "request_roll", input: { kind: "check", dc: 12 } },
        ],
      },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: "Başarı (17)" }] },
      // Hiç istenmemiş bir çağrının sonucu gönderilmez (OpenAI reddeder)
      { role: "user", content: [{ type: "tool_result", tool_use_id: "yok", content: "x" }] },
    ];
    const out = toOpenAiMessages("SİSTEM", history);
    expect(out).toEqual([
      { role: "system", content: "SİSTEM" },
      { role: "user", content: "Kapıyı açıyorum" },
      { role: "system", content: "[DURUM] HP 10/10" },
      {
        role: "assistant",
        content: "Kapı gıcırdıyor.",
        tool_calls: [{ id: "t1", type: "function", function: { name: "request_roll", arguments: JSON.stringify({ kind: "check", dc: 12 }) } }],
      },
      { role: "tool", tool_call_id: "t1", content: "Başarı (17)" },
    ]);
  });

  it("hatalı araç sonucunu işaretler ve metinsiz asistan içeriğini null yapar", () => {
    const out = toOpenAiMessages("S", [
      { role: "assistant", content: [{ type: "tool_use", id: "a", name: "remember", input: {} }] },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "a", content: "geçersiz", is_error: true }, { type: "text", text: "devam" }] },
    ]);
    expect(out[1]).toMatchObject({ role: "assistant", content: null });
    expect(out[2]).toEqual({ role: "tool", tool_call_id: "a", content: "HATA: geçersiz" });
    expect(out[3]).toEqual({ role: "user", content: "devam" });
  });
});

describe("toOpenAiTools", () => {
  it("her DM aracını function tanımına çevirir", () => {
    const tools = toOpenAiTools(DM_TOOLS);
    expect(tools).toHaveLength(DM_TOOLS.length);
    expect(tools[0]).toEqual({ type: "function", function: { name: DM_TOOLS[0].name, description: DM_TOOLS[0].description, parameters: DM_TOOLS[0].input_schema } });
  });
});

describe("createOpenAiAccumulator", () => {
  it("metin deltalarını ve parçalı araç argümanlarını birleştirir", () => {
    const acc = createOpenAiAccumulator();
    expect(acc.push({ choices: [{ delta: { content: "Kurt " } }] })).toBe("Kurt ");
    expect(acc.push({ choices: [{ delta: { content: "saldırıyor." } }] })).toBe("saldırıyor.");
    acc.push({ choices: [{ delta: { tool_calls: [{ index: 0, id: "call_1", function: { name: "start_", arguments: '{"mon' } }] } }] });
    acc.push({ choices: [{ delta: { tool_calls: [{ index: 0, function: { name: "combat", arguments: 'sters":["wolf"]}' } }] } }] });
    acc.push({ choices: [{ delta: { tool_calls: [{ index: 1, id: "call_2", function: { name: "remember", arguments: "{}" } }] } }] });
    acc.push({ choices: [{ delta: {}, finish_reason: "tool_calls" }] });
    expect(acc.finish()).toEqual({
      content: [
        { type: "text", text: "Kurt saldırıyor." },
        { type: "tool_use", id: "call_1", name: "start_combat", input: { monsters: ["wolf"] } },
        { type: "tool_use", id: "call_2", name: "remember", input: {} },
      ],
      stopReason: "tool_use",
    });
  });

  it("uzunluk sınırını max_tokens, ret ve içerik filtresini refusal olarak bildirir", () => {
    const a = createOpenAiAccumulator();
    a.push({ choices: [{ delta: { content: "yarım" }, finish_reason: "length" }] });
    expect(a.finish().stopReason).toBe("max_tokens");

    const b = createOpenAiAccumulator();
    b.push({ choices: [{ delta: { refusal: "Yardımcı olamam." }, finish_reason: "stop" }] });
    expect(b.finish()).toEqual({ content: [{ type: "text", text: "Yardımcı olamam." }], stopReason: "refusal" });

    const c = createOpenAiAccumulator();
    c.push({ choices: [{ delta: {}, finish_reason: "content_filter" }] });
    expect(c.finish().stopReason).toBe("refusal");
  });

  it("bozuk araç argümanını ham olarak saklar, akış hatasında fırlatır", () => {
    const a = createOpenAiAccumulator();
    a.push({ choices: [{ delta: { tool_calls: [{ index: 0, id: "x", function: { name: "remember", arguments: "{bozuk" } }] }, finish_reason: "tool_calls" }] });
    expect(a.finish().content[0]).toMatchObject({ input: { __raw: "{bozuk" } });
    expect(() => createOpenAiAccumulator().push({ error: { message: "sunucu" } })).toThrow("sunucu");
  });
});

describe("splitSse", () => {
  it("data satırlarını ayırır, [DONE]'u atar, yarım satırı bekletir", () => {
    const { events, rest } = splitSse('data: {"a":1}\n\n: yorum\ndata: [DONE]\ndata: {"b"');
    expect(events).toEqual(['{"a":1}']);
    expect(rest).toBe('data: {"b"');
  });
});
