import { describe, expect, it } from "vitest";
import { validateMonsterDef } from "@/engine/codex";
import { monsterSuggestionToInput } from "@/server/workshop/kinds";
import { inputToDef, monsterInputSchema } from "../monster-input";
import { rowToDef } from "../monster-row";

const valid = {
  name: "Gölge Kurt", type: "Canavar", size: "Medium", ac: 13, hp: 22, hitDice: "4d8+4", speed: { walk: 40 },
  str: 14, dex: 15, con: 12, int: 3, wis: 12, cha: 6, cr: 1,
  actions: [{ name: "Isırma", description: "Yakın saldırı.", attack: { bonus: 4, damage: "2d4+2", damageType: "piercing", reach: "5 ft" } }],
};

describe("homebrew canavar girdisi", () => {
  it("yalnızca yürüme hızı olan canavarı kabul eder (diğer hızlar isteğe bağlı)", () => {
    const r = monsterInputSchema.safeParse(valid);
    expect(r.success).toBe(true);
    expect(monsterInputSchema.safeParse({ ...valid, speed: { walk: 30, fly: 60 } }).success).toBe(true);
    expect(monsterInputSchema.safeParse({ ...valid, speed: { teleport: 30 } }).success).toBe(false);
  });
  it("varsayılanları doldurur, XP'yi MO'dan türetir ve motor doğrulamasından geçer", () => {
    const input = monsterInputSchema.parse(valid);
    const def = inputToDef("hb-0123456789ab", input);
    expect(def).toMatchObject({ xp: 200, homebrew: true, nameEn: "Gölge Kurt", alignment: "Tarafsız", languages: "—" });
    expect(validateMonsterDef(def)).toEqual([]);
  });
  it("bilinmeyen alanları, geçersiz MO'yu ve eylemsiz canavarı reddeder", () => {
    expect(monsterInputSchema.safeParse({ ...valid, ownerId: "baska" }).success).toBe(false);
    expect(monsterInputSchema.safeParse({ ...valid, cr: 0.3 }).success).toBe(false);
    expect(monsterInputSchema.safeParse({ ...valid, actions: [] }).success).toBe(false);
  });
  it("AI önerisi dönüştürülünce şemadan geçer", () => {
    const s = monsterSuggestionToInput({
      name: "Sis Yiyen", type: "Sapkın", size: "Medium", alignment: "", ac: 13, hp: 27, hitDice: "5d8+5", speedWalk: 30, speedFly: 0, speedSwim: 20,
      str: 12, dex: 14, con: 12, int: 6, wis: 12, cha: 6, cr: 1, senses: "", languages: "", resistances: [], immunities: [], conditionImmunities: [], traits: [],
      actions: [{ name: "Pençe", description: "x", attackBonus: 4, damage: "2d6+2", damageType: "slashing" }], description: "", habitat: "", behavior: "", lore: "",
    });
    expect(monsterInputSchema.safeParse(s).success).toBe(true);
  });
  it("veritabanı satırından tanıma: JSON alanları güvenle dönüştürülür", () => {
    const def = rowToDef({ id: "m1", key: null, ownerId: "u", name: "X", nameEn: null, type: "t", size: "Small", alignment: null, ac: 10, hp: 5, hitDice: "2d6", speed: "bozuk", str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, savingThrows: null, skills: null, resistances: null, immunities: null, vulnerabilities: null, conditionImmunities: null, senses: null, languages: null, cr: 0, xp: 10, traits: null, actions: null, bonusActions: null, reactions: null, legendaryActions: null, description: null, habitat: null, behavior: null, lore: null } as never);
    expect(def).toMatchObject({ key: "m1", speed: { walk: 30 }, actions: [], homebrew: true, languages: "—" });
  });
});
