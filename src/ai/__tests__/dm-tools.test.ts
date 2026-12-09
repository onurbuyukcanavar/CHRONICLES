import { describe, expect, it } from "vitest";
import { DM_TOOLS, DM_TOOL_NAMES, isDmTool, parseToolInput, ToolInputs } from "../dm-tools";

describe("DM araç tanımları", () => {
  it("her Zod şemasının bir JSON tanımı var ve tersi", () => {
    expect(DM_TOOLS.map((t) => t.name).sort()).toEqual([...DM_TOOL_NAMES].sort());
  });
  it("strict mod için tüm nesneler additionalProperties:false ve required listeleri properties içinde", () => {
    const walk = (s: Record<string, unknown>) => {
      if (s.type === "object") {
        expect(s.additionalProperties).toBe(false);
        const props = (s.properties ?? {}) as Record<string, Record<string, unknown>>;
        for (const r of (s.required as string[]) ?? []) expect(Object.keys(props)).toContain(r);
        Object.values(props).forEach(walk);
      }
      if (s.type === "array" && s.items) walk(s.items as Record<string, unknown>);
    };
    DM_TOOLS.forEach((t) => walk(t.input_schema));
  });
  it("JSON şemasındaki zorunlu alanlar Zod'da da zorunlu", () => {
    for (const t of DM_TOOLS) {
      const required = (t.input_schema.required as string[]) ?? [];
      const shape = ToolInputs[t.name].shape as Record<string, { isOptional(): boolean }>;
      for (const r of required) expect(shape[r].isOptional(), `${t.name}.${r}`).toBe(false);
    }
  });
});

describe("parseToolInput", () => {
  it("geçerli zar isteğini kabul eder", () => {
    const r = parseToolInput("request_roll", { kind: "check", skill: "perception", dc: 15, reason: "Kapının ardını dinle" });
    expect(r.ok).toBe(true);
  });
  it("bilinmeyen beceriyi ve aralık dışı KS'yi reddeder", () => {
    expect(parseToolInput("request_roll", { kind: "check", skill: "hacking", dc: 15, reason: "x" }).ok).toBe(false);
    expect(parseToolInput("request_roll", { kind: "save", ability: "dex", dc: 99, reason: "x" }).ok).toBe(false);
  });
  it("canavar anahtarı biçimini doğrular (varlık kontrolü yürütücüdedir)", () => {
    expect(parseToolInput("start_combat", { monsters: [{ key: "wolf", count: 3 }] }).ok).toBe(true);
    expect(parseToolInput("start_combat", { monsters: [{ key: "hb-0123456789ab", count: 1 }] }).ok).toBe(true);
    expect(parseToolInput("start_combat", { monsters: [{ key: "Wolf; DROP", count: 1 }] }).ok).toBe(false);
  });
  it("reveal_lore: ad ve düzey", () => {
    expect(parseToolInput("reveal_lore", { name: "Kara Kule", level: "heard" }).ok).toBe(true);
    expect(parseToolInput("reveal_lore", { name: "Kara Kule", level: "unknown" }).ok).toBe(false);
    expect(parseToolInput("reveal_lore", { name: "", level: "partial" }).ok).toBe(false);
  });
  it("zar notasyonunu doğrular (yalnızca standart zarlar)", () => {
    expect(parseToolInput("damage_player", { dice: "2d6+3", damage_type: "fire", reason: "tuzak" }).ok).toBe(true);
    expect(parseToolInput("damage_player", { dice: "100d100", damage_type: "fire", reason: "tuzak" }).ok).toBe(false);
    expect(parseToolInput("damage_player", { dice: "1d7", damage_type: "fire", reason: "tuzak" }).ok).toBe(false);
  });
  it("XP ve altın sınırları", () => {
    expect(parseToolInput("award_xp", { amount: 0, reason: "x" }).ok).toBe(false);
    expect(parseToolInput("change_gold", { gp: 5000, reason: "x" }).ok).toBe(false);
    expect(parseToolInput("change_gold", { gp: -20, reason: "rüşvet" }).ok).toBe(true);
  });
  it("kesik (truncated) girdide anlaşılır hata döndürür", () => {
    const r = parseToolInput("set_scene", { title: "Mağara" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/location/);
  });
  it("isDmTool yalnızca sabit seti tanır", () => {
    expect(isDmTool("remember")).toBe(true);
    expect(isDmTool("delete_database")).toBe(false);
  });
});

describe("dünya araçları", () => {
  it("set_scene yeni atmosfer alanlarını doğrular; reveal_location düzey ister", () => {
    expect(parseToolInput("set_scene", { title: "Liman", location: "Kül Limanı", mood: "somber", lighting: "dim", time_of_day: "night", weather: "rain", temperature: "cold", visibility: "limited", location_kind: "port", sound: "harbor" }).ok).toBe(true);
    expect(parseToolInput("set_scene", { title: "Liman", location: "Kül Limanı", mood: "somber", lighting: "dim", time_of_day: "night", weather: "hafif çisenti" }).ok).toBe(false);
    expect(parseToolInput("reveal_location", { name: "Kül Limanı", level: "known" }).ok).toBe(true);
    expect(parseToolInput("reveal_location", { name: "Kül Limanı", level: "unknown" }).ok).toBe(false);
  });
});

describe("kampanya araçları", () => {
  it("görev, hedef ve NPC tutumu girdilerini doğrular", () => {
    expect(parseToolInput("update_quest", { quest: "Kayıp Mektup", status: "completed" }).ok).toBe(true);
    expect(parseToolInput("update_quest", { quest: "Kayıp Mektup", status: "unknown" }).ok).toBe(false);
    expect(parseToolInput("complete_objective", { quest: "Kayıp Mektup", objective: 1 }).ok).toBe(true);
    expect(parseToolInput("complete_objective", { quest: "Kayıp Mektup", objective: 0 }).ok).toBe(false);
    expect(parseToolInput("npc_attitude", { npc: "Hancı", delta: 15, reason: "Yardım etti" }).ok).toBe(true);
    expect(parseToolInput("npc_attitude", { npc: "Hancı", delta: 0, reason: "—" }).ok).toBe(false);
    expect(parseToolInput("npc_attitude", { npc: "Hancı", delta: 90, reason: "Çok" }).ok).toBe(false);
  });
});
