import { describe, expect, it } from "vitest";
import { validateMonsterDef } from "@/engine/codex";
import { xpForCr } from "@/engine/encounter";
import type { MonsterDef } from "@/content/srd/monsters";
import { monsterSuggestionToInput, PAYLOAD_SCHEMAS, PAYLOAD_TOOL_SCHEMAS, parsePayload, toolNameFor, WORKSHOP_INSTRUCTIONS, WORKSHOP_KIND_INFO, WORKSHOP_KINDS, type MonsterSuggestion } from "../kinds";

const suggestion: MonsterSuggestion = {
  name: "Sis Yiyen", type: "Sapkın", size: "Medium", alignment: "Tarafsız Kötü", ac: 13, hp: 27, hitDice: "5d8+5",
  speedWalk: 30, speedFly: 0, speedSwim: 20, str: 12, dex: 14, con: 12, int: 6, wis: 12, cha: 6, cr: 1,
  senses: "Karanlık görüş 60 ft", languages: "", resistances: ["cold"], immunities: [], conditionImmunities: ["charmed"],
  traits: [{ name: "Sis Bedeni", description: "Sisli alanda saldırılara dezavantaj verir." }],
  actions: [
    { name: "Pençe", description: "Yakın saldırı.", attackBonus: 4, damage: "2d6+2", damageType: "slashing" },
    { name: "Ürkütücü Fısıltı", description: "Saldırı değil.", attackBonus: 0, damage: "", damageType: "" },
  ],
  description: "Sislerde avlanan bir yaratık.", habitat: "Bataklık", behavior: "Pusu kurar.", lore: "",
};

describe("atölye öneri türleri", () => {
  it("her tür için şema, araç şeması, talimat ve etiket var", () => {
    for (const k of WORKSHOP_KINDS) {
      expect(PAYLOAD_SCHEMAS[k]).toBeDefined();
      expect(PAYLOAD_TOOL_SCHEMAS[k]).toBeDefined();
      expect(WORKSHOP_INSTRUCTIONS[k].length).toBeGreaterThan(20);
      expect(WORKSHOP_KIND_INFO[k].label).toBeTruthy();
      expect(toolNameFor(k)).toMatch(/^oneri_[a-z]+$/);
    }
  });
  it("araç şemaları strict mod kurallarına uyar (additionalProperties:false, tüm alanlar zorunlu)", () => {
    const walk = (s: Record<string, unknown>) => {
      if (s.type === "object") {
        expect(s.additionalProperties).toBe(false);
        expect([...(s.required as string[])].sort()).toEqual(Object.keys(s.properties as object).sort());
        Object.values(s.properties as Record<string, Record<string, unknown>>).forEach(walk);
      }
      if (s.type === "array") walk(s.items as Record<string, unknown>);
    };
    for (const k of WORKSHOP_KINDS) walk(PAYLOAD_TOOL_SCHEMAS[k] as Record<string, unknown>);
  });
  it("araç şemasındaki alanlar zod şemasıyla aynı (üst düzey)", () => {
    for (const k of WORKSHOP_KINDS) {
      const zodKeys = Object.keys((PAYLOAD_SCHEMAS[k] as unknown as { shape: object }).shape).sort();
      expect(Object.keys((PAYLOAD_TOOL_SCHEMAS[k] as { properties: object }).properties).sort(), k).toEqual(zodKeys);
    }
  });
  it("geçersiz yükü anlaşılır hatalarla reddeder", () => {
    const r = parsePayload("branches", { options: [{ label: "Tek" }] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(" ")).toMatch(/options/);
    expect(parsePayload("secrets", { secrets: ["Değirmenci aslında kaçakçı."] }).ok).toBe(true);
    expect(parsePayload("scene", { description: "x", mood: "happy", lightLevel: "dim", timeOfDay: "night", weather: "", possibleEvents: "", dmNotes: "" }).ok).toBe(false);
  });
  it("AI canavar önerisi motor doğrulamasından geçen Bestiary girdisine dönüşür", () => {
    expect(parsePayload("monster", { monster: suggestion }).ok).toBe(true);
    const input = monsterSuggestionToInput(suggestion);
    expect(input.speed).toEqual({ walk: 30, swim: 20 });
    expect(input.actions[0].attack).toEqual({ bonus: 4, damage: "2d6+2", damageType: "slashing" });
    expect(input.actions[1]).not.toHaveProperty("attack");
    expect(input.languages).toBe("—");
    expect(input).not.toHaveProperty("immunities");
    const def = { ...input, key: "hb-000000000000", nameEn: input.name, xp: xpForCr(input.cr)! } as MonsterDef;
    expect(validateMonsterDef(def)).toEqual([]);
  });
  it("geçersiz Meydan Okuma reddedilir", () => {
    expect(parsePayload("monster", { monster: { ...suggestion, cr: 0.3 } }).ok).toBe(false);
  });
});
