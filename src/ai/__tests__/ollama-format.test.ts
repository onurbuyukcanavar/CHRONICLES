import { describe, expect, it } from "vitest";
import { DM_TOOLS } from "../dm-tools";
import { createOllamaAccumulator, isThinkingOnly, thinkSetting, toOllamaMessages, toOllamaTools } from "../ollama-format";
import type { StoredMessage } from "../loop";

describe("toOllamaMessages", () => {
  it("başa sistem istemini koyar, düşünmeyi atar, araç çağrılarını ve sonuçlarını eşler", () => {
    const history: StoredMessage[] = [
      { role: "user", content: "Kapıyı açıyorum" },
      { role: "system", content: "[DURUM] HP 10/10" },
      {
        role: "assistant",
        content: [
          { type: "thinking", thinking: "gizli", signature: "x" },
          { type: "text", text: "Kapı gıcırdıyor." },
          { type: "tool_use", id: "t1", name: "request_roll", input: { kind: "check", reason: "kilit", skill: "sleight_of_hand", dc: 12 } },
        ],
      },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: "Başarı (17)" }] },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "t2", content: "kötü", is_error: true }] },
    ];
    const out = toOllamaMessages("SİSTEM", history);
    expect(out[0]).toEqual({ role: "system", content: "SİSTEM" });
    expect(out[1]).toEqual({ role: "user", content: "Kapıyı açıyorum" });
    expect(out[2].role).toBe("system");
    expect(out[3]).toEqual({
      role: "assistant",
      content: "Kapı gıcırdıyor.",
      tool_calls: [{ function: { name: "request_roll", arguments: { kind: "check", reason: "kilit", skill: "sleight_of_hand", dc: 12 } } }],
    });
    expect(JSON.stringify(out)).not.toContain("gizli");
    expect(out[4]).toEqual({ role: "tool", content: "Başarı (17)", tool_name: "request_roll" });
    expect(out[5]).toEqual({ role: "tool", content: "HATA: kötü" });
  });

  it("özet işaretli çok bloklu kullanıcı mesajını metin olarak birleştirir", () => {
    const out = toOllamaMessages("S", [{ role: "user", content: [{ type: "text", text: "ÖZET" }, { type: "text", text: "eylem" }] }]);
    expect(out[1]).toEqual({ role: "user", content: "ÖZET\n\neylem" });
  });
});

describe("toOllamaTools", () => {
  it("her DM aracını function biçimine çevirir", () => {
    const tools = toOllamaTools(DM_TOOLS);
    expect(tools).toHaveLength(DM_TOOLS.length);
    expect(tools[0]).toMatchObject({ type: "function", function: { name: DM_TOOLS[0].name } });
  });
});

describe("createOllamaAccumulator", () => {
  it("metin parçalarını birleştirir ve end_turn ile biter", () => {
    const acc = createOllamaAccumulator(() => "id");
    expect(acc.push({ message: { content: "Mer" } })).toBe("Mer");
    acc.push({ message: { content: "haba" } });
    acc.push({ done: true, done_reason: "stop" });
    expect(acc.finish()).toEqual({ content: [{ type: "text", text: "Merhaba" }], stopReason: "end_turn" });
  });

  it("araç çağrılarına kimlik verir; dize argümanları ayrıştırır", () => {
    let n = 0;
    const acc = createOllamaAccumulator(() => `id${++n}`);
    acc.push({ message: { content: "", tool_calls: [{ function: { name: "award_xp", arguments: { amount: 50, reason: "x" } } }] } });
    acc.push({ message: { tool_calls: [{ function: { name: "next_turn", arguments: "{}" } }] } });
    acc.push({ done: true, done_reason: "stop" });
    const turn = acc.finish();
    expect(turn.stopReason).toBe("tool_use");
    expect(turn.content).toEqual([
      { type: "tool_use", id: "id1", name: "award_xp", input: { amount: 50, reason: "x" } },
      { type: "tool_use", id: "id2", name: "next_turn", input: {} },
    ]);
  });

  it("length → max_tokens; hata parçası fırlatır", () => {
    const acc = createOllamaAccumulator(() => "id");
    acc.push({ message: { content: "yarım" }, done: true, done_reason: "length" });
    expect(acc.finish().stopReason).toBe("max_tokens");
    expect(() => createOllamaAccumulator(() => "id").push({ error: "model yok" })).toThrow("model yok");
  });
});

describe("düşünme ayarı (think)", () => {
  const hybrid = { capabilities: ["completion", "tools", "thinking"], model_info: { "general.basename": "Qwen3" } };
  const thinkingOnly = { capabilities: ["completion", "tools", "thinking"], model_info: { "general.finetune": "Thinking" } };
  const plain = { capabilities: ["completion", "tools"], model_info: {} };

  it("yalnızca düşünen ince ayarı adından ya da model bilgisinden tanır", () => {
    expect(isThinkingOnly("qwen3:4b", thinkingOnly)).toBe(true);
    expect(isThinkingOnly("qwen3:4b-thinking", null)).toBe(true);
    expect(isThinkingOnly("qwen3:4b-instruct", hybrid)).toBe(false);
  });

  it("açılıp kapatılabilen modelde varsayılan olarak kapatır, OLLAMA_THINK ile açar", () => {
    expect(thinkSetting("qwen3:8b", hybrid, false)).toBe(false);
    expect(thinkSetting("qwen3:8b", hybrid, true)).toBe(true);
  });

  it("yalnızca düşünen modelde açık bırakır: akıl yürütme oyuncuya giden metne karışmaz", () => {
    expect(thinkSetting("qwen3:4b", thinkingOnly, false)).toBe(true);
  });

  it("düşünme yeteneği yoksa ya da bilinmiyorsa alanı göndermez", () => {
    expect(thinkSetting("llama3.1", plain, false)).toBeUndefined();
    expect(thinkSetting("x", null, true)).toBeUndefined();
  });
});
