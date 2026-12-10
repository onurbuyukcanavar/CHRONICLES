import { describe, expect, it } from "vitest";
import { choicesSchema, connectSchema, effectsSchema, requirementSchema, sceneSchema } from "../schemas";

describe("stüdyo şemaları", () => {
  it("motor etki biçimlerini kabul eder, hatalıları reddeder", () => {
    expect(effectsSchema.safeParse([{ type: "gold", amount: 5 }, { type: "quest", quest: "q1", status: "active" }, { type: "attitude", npc: "n1", delta: -20 }]).success).toBe(true);
    expect(effectsSchema.safeParse([{ type: "gold", amount: 0 }]).success).toBe(false);
    expect(effectsSchema.safeParse([{ type: "damage", dice: "çok", damageType: "fire", reason: "x" }]).success).toBe(false);
    expect(effectsSchema.safeParse([{ type: "flag", flag: "boşluklu bayrak" }]).success).toBe(false);
    expect(effectsSchema.safeParse([{ type: "eval", code: "x" }]).success).toBe(false);
  });

  it("kodeks etkisi: yalnızca monster:/entry: referansı ve geçerli düzey", () => {
    expect(effectsSchema.safeParse([{ type: "codex", ref: "monster:wolf", level: "heard" }, { type: "codex", ref: "entry:clx123", level: "discovered" }]).success).toBe(true);
    expect(effectsSchema.safeParse([{ type: "codex", ref: "npc:n1", level: "heard" }]).success).toBe(false);
    expect(effectsSchema.safeParse([{ type: "codex", ref: "monster:wolf", level: "unknown" }]).success).toBe(false);
    expect(effectsSchema.safeParse([{ type: "codex", ref: "monster:wolf x", level: "heard" }]).success).toBe(false);
  });

  it("koşulda bilinmeyen alanı reddeder", () => {
    expect(requirementSchema.safeParse({ flag: "obj:abc", quest: { id: "q", status: "active" } }).success).toBe(true);
    expect(requirementSchema.safeParse({ hack: true }).success).toBe(false);
  });

  it("sahne atmosfer alanları sabit listeden gelir", () => {
    expect(sceneSchema.safeParse({ name: "Han", description: "", mood: "festive", weather: "rain", soundKey: "tavern" }).success).toBe(true);
    expect(sceneSchema.safeParse({ name: "Han", description: "", weather: "asit yağmuru" }).success).toBe(false);
    expect(sceneSchema.safeParse({ name: "Han", description: "", campaignId: "baska" }).success).toBe(false);
    expect(sceneSchema.safeParse({ name: "Han", description: "", sketchKey: "genel-kamp" }).success).toBe(true);
    expect(sceneSchema.safeParse({ name: "Han", description: "", sketchKey: null }).success).toBe(true);
    expect(sceneSchema.safeParse({ name: "Han", description: "", isCheckpoint: true }).success).toBe(true);
    expect(sceneSchema.safeParse({ name: "Han", description: "", isCheckpoint: "evet" }).success).toBe(false);
    expect(sceneSchema.safeParse({ name: "Han", description: "", sketchKey: "https://kotu.example/resim.png" }).success).toBe(false);
  });

  it("seçim sonuçları tür başına anahtarlanır", () => {
    const ok = choicesSchema.safeParse({ choices: [{ label: "İkna et", kind: "check", checkKind: "check", skill: "persuasion", dc: 12, outcomes: { success: { toSceneId: "s2" }, failure: { text: "Olmadı" } } }] });
    expect(ok.success).toBe(true);
    expect(choicesSchema.safeParse({ choices: [{ label: "X", kind: "magic", outcomes: {} }] }).success).toBe(false);
    expect(choicesSchema.safeParse({ choices: [{ label: "X", kind: "check", skill: "uçmak", dc: 12, outcomes: {} }] }).success).toBe(false);
  });
});

describe("connectSchema (düğüm düzenleyici bağlantısı)", () => {
  it("iki farklı sahneyi ve boş olmayan seçenek metnini kabul eder", () => {
    expect(connectSchema.safeParse({ fromId: "a", toId: "b", label: "  Kuyuya bak " }).data).toEqual({ fromId: "a", toId: "b", label: "Kuyuya bak" });
  });
  it("sahnenin kendine bağlanmasını, boş metni ve fazladan alanı reddeder", () => {
    expect(connectSchema.safeParse({ fromId: "a", toId: "a", label: "x" }).success).toBe(false);
    expect(connectSchema.safeParse({ fromId: "a", toId: "b", label: "   " }).success).toBe(false);
    expect(connectSchema.safeParse({ fromId: "a", toId: "b", label: "x", kind: "check" }).success).toBe(false);
  });
});
