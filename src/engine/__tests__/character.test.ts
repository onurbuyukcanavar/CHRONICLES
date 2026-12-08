import { describe, expect, it } from "vitest";
import { buildCharacter, CharacterValidationError, validateCreation, type CharacterCreationInput } from "../character";
import { computeSheet, type CharacterSnapshot } from "../sheet";
import { planLevelUp } from "../progression";
import { ARMOR, WEAPONS } from "@/content/srd/equipment";

const fighter = (p: Partial<CharacterCreationInput> = {}): CharacterCreationInput => ({
  name: "Aras Demirel",
  speciesKey: "dwarf",
  classKey: "fighter",
  classSkills: ["perception", "survival"],
  fightingStyle: "defense",
  backgroundKey: "soldier",
  backgroundBonus: { str: 2, con: 1 },
  abilityMethod: "standard",
  baseScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
  languages: ["dwarvish", "giant"],
  classEquipment: "package",
  backgroundEquipment: "package",
  cantrips: [],
  spells: [],
  ...p,
});

const wizard = (p: Partial<CharacterCreationInput> = {}): CharacterCreationInput => ({
  name: "Lirael",
  speciesKey: "elf",
  speciesOption: "high-elf",
  speciesSkills: ["perception"],
  classKey: "wizard",
  classSkills: ["investigation", "medicine"],
  backgroundKey: "sage",
  backgroundBonus: { int: 2, con: 1 },
  abilityMethod: "pointbuy",
  baseScores: { str: 8, dex: 14, con: 14, int: 15, wis: 12, cha: 8 },
  languages: ["elvish", "draconic"],
  classEquipment: "package",
  backgroundEquipment: "gold",
  cantrips: ["fire-bolt", "mage-hand", "light"],
  spells: ["magic-missile", "shield", "mage-armor", "sleep", "detect-magic", "burning-hands"],
  initiateCantrips: ["ray-of-frost", "prestidigitation"],
  initiateSpell: "find-familiar",
  ...p,
});

describe("karakter oluşturma doğrulaması", () => {
  it("geçerli bir savaşçıyı kabul eder", () => {
    expect(validateCreation(fighter())).toEqual([]);
  });
  it("geçerli bir büyücüyü kabul eder", () => {
    expect(validateCreation(wizard())).toEqual([]);
  });
  it("geçmişle çakışan beceriyi reddeder", () => {
    expect(validateCreation(fighter({ classSkills: ["athletics", "survival"] })).join()).toMatch(/geçmişten/);
  });
  it("sınıf listesinde olmayan beceriyi reddeder", () => {
    expect(validateCreation(fighter({ classSkills: ["arcana", "survival"] })).length).toBeGreaterThan(0);
  });
  it("yanlış sayıda cantrip reddedilir", () => {
    expect(validateCreation(wizard({ cantrips: ["fire-bolt"] })).join()).toMatch(/cantrip/);
  });
  it("başka sınıfın büyüsünü reddeder", () => {
    expect(validateCreation(wizard({ spells: ["cure-wounds", "shield", "mage-armor", "sleep", "detect-magic", "burning-hands"] })).join()).toMatch(/Geçersiz büyü/);
  });
  it("savaşçı dövüş stili gerektirir", () => {
    expect(validateCreation(fighter({ fightingStyle: undefined })).join()).toMatch(/Dövüş Stili/);
  });
  it("tür seçeneği gerektiren türler", () => {
    expect(validateCreation(wizard({ speciesOption: undefined })).join()).toMatch(/Elf Soyu/);
  });
  it("buildCharacter geçersiz girdide hata fırlatır", () => {
    expect(() => buildCharacter(fighter({ name: "" }))).toThrow(CharacterValidationError);
  });
});

describe("karakter inşası", () => {
  it("savaşçı CP, yeterlilik ve ekipmanını hesaplar", () => {
    const c = buildCharacter(fighter());
    // Day 14+1 = 15 → +2; d10 + 2 + Cüce Sağlamlığı 1 = 13
    expect(c.maxHp).toBe(13);
    expect(c.finalScores.str).toBe(17);
    expect(c.proficiencies.filter((p) => p.type === "save").map((p) => p.key).sort()).toEqual(["con", "str"]);
    expect(c.proficiencies.some((p) => p.type === "skill" && p.key === "athletics")).toBe(true);
    expect(c.items.find((i) => i.key === "chain-mail")).toBeTruthy();
    expect(c.items.find((i) => i.key === "spear")).toBeTruthy();
    expect(c.gp).toBe(4 + 14);
    expect(c.spellSlots).toEqual([]);
    expect(c.features.some((f) => f.featureKey === "second-wind" && f.usesMax === 2)).toBe(true);
    expect(c.features.some((f) => f.featureKey === "savage-attacker")).toBe(true);
  });
  it("büyücü yuvaları, büyü kitabı ve tür cantripini kaydeder", () => {
    const c = buildCharacter(wizard());
    expect(c.spellSlots).toEqual([{ slotLevel: 1, max: 2, isPact: false }]);
    const book = c.spells.filter((s) => s.inSpellbook);
    expect(book).toHaveLength(6);
    expect(book.filter((s) => s.prepared)).toHaveLength(4);
    expect(c.spells.some((s) => s.spellKey === "prestidigitation" && s.source === "species")).toBe(true);
    expect(c.spells.some((s) => s.spellKey === "find-familiar" && s.source === "feat")).toBe(true);
    expect(c.gp).toBe(5 + 50);
    expect(c.maxHp).toBe(6 + 2);
  });
  it("insan Kahramanca İlham ile başlar", () => {
    const c = buildCharacter(fighter({ speciesKey: "human", speciesSkills: ["insight"], versatileFeat: "alert", languages: ["elvish", "orc"] }));
    expect(c.heroicInspiration).toBe(true);
    expect(c.features.some((f) => f.featureKey === "alert")).toBe(true);
  });
});

function snapshotFrom(input: CharacterCreationInput, equip: string[]): CharacterSnapshot {
  const c = buildCharacter(input);
  const inventory = c.items.map((it, i) => {
    const wpn = WEAPONS.find((w) => w.key === it.key);
    const arm = ARMOR.find((a) => a.key === it.key);
    return {
      id: `i${i}`, quantity: it.qty, equipped: equip.includes(it.key), attuned: false,
      item: {
        key: it.key, name: wpn?.name ?? arm?.name ?? it.key,
        category: wpn ? "weapon" : arm ? (arm.category === "shield" ? "shield" : "armor") : "gear",
        weightLb: wpn?.weight ?? arm?.weight ?? 1,
        armorCategory: arm?.category ?? null, baseAc: arm?.baseAc ?? null, dexCap: arm?.dexCap ?? null,
        strengthReq: arm?.strengthReq ?? null, stealthDisadvantage: arm?.stealthDisadvantage ?? false,
        damageDice: wpn?.damage ?? null, damageType: wpn?.damageType ?? null, versatileDice: wpn?.versatile ?? null,
        weaponCategory: wpn?.category ?? null, rangeType: wpn?.range ?? null, rangeNormal: wpn?.normalRange ?? null,
        rangeLong: wpn?.longRange ?? null, properties: wpn?.properties ?? [], mastery: wpn?.mastery ?? null,
        requiresAttunement: false, effects: null,
      },
    };
  });
  return {
    level: 1, speciesKey: input.speciesKey, speciesOption: input.speciesOption ?? null, size: c.size, exhaustion: 0, xp: 0,
    abilities: c.abilities, classes: [{ classKey: input.classKey, subclassKey: null, level: 1 }],
    proficiencies: c.proficiencies.map((p) => ({ type: p.type, key: p.key, expertise: !!p.expertise })),
    features: c.features.map((f) => ({ featureKey: f.featureKey, sourceKey: f.sourceKey, sourceType: f.sourceType })),
    inventory, conditions: [],
  };
}

describe("karakter sayfası", () => {
  it("zincir zırh + Savunma stili ZS 17, ekipman değişince güncellenir", () => {
    const snap = snapshotFrom(fighter(), ["chain-mail", "greatsword"]);
    const sheet = computeSheet(snap);
    expect(sheet.armorClass).toBe(17);
    const gs = sheet.attacks.find((a) => a.name === "Büyük Kılıç")!;
    expect(gs.attackBonus).toBe(3 + 2);
    expect(gs.damage).toBe("2d6+3");
    const unarmored = computeSheet({ ...snap, inventory: snap.inventory.map((i) => ({ ...i, equipped: false })) });
    expect(unarmored.armorClass).toBe(11);
  });
  it("büyücü büyü KS ve pasif algı", () => {
    const sheet = computeSheet(snapshotFrom(wizard(), ["quarterstaff"]));
    expect(sheet.spellcasting?.saveDc).toBe(8 + 3 + 2);
    expect(sheet.passivePerception).toBe(10 + 1 + 2);
    expect(sheet.darkvision).toBe(60);
  });
});

describe("seviye atlama", () => {
  const base = { speciesKey: "human", scores: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 8 } };
  it("yetersiz XP ile seviye atlanamaz", () => {
    expect(planLevelUp({ ...base, classKey: "fighter", currentLevel: 1, xp: 100 }).errors.length).toBeGreaterThan(0);
  });
  it("sabit ortalama CP artışı ve yeni özellikler", () => {
    const p = planLevelUp({ ...base, classKey: "fighter", currentLevel: 1, xp: 300 });
    expect(p.errors).toEqual([]);
    expect(p.hpGain).toBe(6 + 2);
    expect(p.newFeatures.map((f) => f.featureKey)).toContain("action-surge");
  });
  it("3. seviyede alt sınıf gerekir", () => {
    expect(planLevelUp({ ...base, classKey: "fighter", currentLevel: 2, xp: 900 }).needsSubclass).toBe(true);
    const ok = planLevelUp({ ...base, classKey: "fighter", currentLevel: 2, xp: 900, subclassKey: "champion" });
    expect(ok.errors).toEqual([]);
    expect(ok.newFeatures.map((f) => f.featureKey)).toContain("improved-critical");
  });
  it("4. seviyede ASI; Dayanıklılık artışı geriye dönük CP verir", () => {
    const p = planLevelUp({ ...base, classKey: "fighter", currentLevel: 3, xp: 2700, subclassKey: "champion", asi: { con: 2 } });
    expect(p.errors).toEqual([]);
    expect(p.hpGain).toBe(6 + 3 + 3);
  });
  it("geçersiz ASI reddedilir", () => {
    expect(planLevelUp({ ...base, classKey: "fighter", currentLevel: 3, xp: 2700, subclassKey: "champion", asi: { str: 3 } }).errors.length).toBeGreaterThan(0);
  });
});
