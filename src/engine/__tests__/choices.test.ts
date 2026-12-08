import { describe, expect, it } from "vitest";
import { buildCharacter, validateCreation, type CharacterCreationInput } from "../character";
import { choicesForLevel, validateChoices } from "../choices";
import { planLevelUp } from "../progression";
import { CLASSES } from "@/content/srd/classes";

const rogue = (p: Partial<CharacterCreationInput> = {}): CharacterCreationInput => ({
  name: "Nehir",
  speciesKey: "halfling",
  classKey: "rogue",
  classSkills: ["acrobatics", "perception", "investigation", "deception"],
  backgroundKey: "criminal",
  backgroundBonus: { dex: 2, con: 1 },
  abilityMethod: "standard",
  baseScores: { str: 8, dex: 15, con: 13, int: 12, wis: 14, cha: 10 },
  languages: ["halfling", "elvish"],
  classEquipment: "package",
  backgroundEquipment: "package",
  cantrips: [],
  spells: [],
  expertise: ["stealth", "perception"],
  ...p,
});

const baseLevel = { speciesKey: "elf", scores: { str: 8, dex: 14, con: 14, int: 17, wis: 12, cha: 10 } };

describe("özellik seçimleri", () => {
  it("Düzenbaz 1. seviyede 2 Uzmanlık ister; geçmiş becerisi de seçilebilir", () => {
    expect(validateCreation(rogue())).toEqual([]);
    const built = buildCharacter(rogue());
    const stealth = built.proficiencies.find((p) => p.type === "skill" && p.key === "stealth");
    expect(stealth?.expertise).toBe(true);
    expect(built.proficiencies.find((p) => p.key === "acrobatics")?.expertise).toBeFalsy();
  });
  it("Uzmanlık eksik veya yeterli olunmayan beceride reddedilir", () => {
    expect(validateCreation(rogue({ expertise: ["stealth"] })).join()).toMatch(/Uzmanlık/);
    expect(validateCreation(rogue({ expertise: ["stealth", "arcana"] })).join()).toMatch(/Arkana/);
  });
  it("Uzmanlık vermeyen sınıfta Uzmanlık seçimi reddedilir", () => {
    expect(validateCreation(rogue({ classKey: "fighter", classSkills: ["acrobatics", "perception"], fightingStyle: "defense", expertise: ["stealth"] })).join()).toMatch(/Uzmanlık seçimi yok/);
  });
  it("Büyücü 2. seviye Bilgin yalnızca listedeki yeterli becerilerden seçer", () => {
    const c = choicesForLevel(CLASSES.wizard, 2, ["arcana", "history", "perception", "insight"], []);
    expect(c.expertise).toEqual({ count: 1, from: ["arcana", "history"] });
  });
  it("seviye atlarken Uzmanlık seçimi zorunlu ve doğrulanır", () => {
    const input = { ...baseLevel, classKey: "wizard", currentLevel: 1, xp: 300, proficientSkills: ["arcana" as const, "history" as const] };
    expect(planLevelUp(input).errors.join()).toMatch(/Uzmanlık/);
    expect(planLevelUp({ ...input, expertise: ["arcana"] }).errors).toEqual([]);
    expect(planLevelUp({ ...input, expertise: ["perception"] }).errors.length).toBeGreaterThan(0);
  });
  it("zaten uzman olunan beceri tekrar seçilemez", () => {
    const c = choicesForLevel(CLASSES.bard, 2, ["performance", "persuasion", "history"], ["performance"]);
    expect(c.expertise?.from).toEqual(["persuasion", "history"]);
  });
  it("Korucu 2. seviyede 1 Uzmanlık ve 2 bilinmeyen dil seçer", () => {
    const c = choicesForLevel(CLASSES.ranger, 2, ["survival", "stealth"], []);
    expect(c.languages).toBe(2);
    expect(validateChoices(c, { expertise: ["survival"], languages: ["sylvan", "giant"] }, ["common", "elvish"])).toEqual([]);
    expect(validateChoices(c, { expertise: ["survival"], languages: ["elvish", "giant"] }, ["common", "elvish"]).join()).toMatch(/zaten biliniyor/);
    expect(validateChoices(c, { expertise: ["survival"], languages: ["thievesCant", "giant"] }, []).join()).toMatch(/Geçersiz dil/);
  });
});
