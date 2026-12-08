import { describe, expect, it } from "vitest";
import {
  abilityModifier, armorClass, levelForXp, maxHitPoints, pointBuyCost, proficiencyBonus, skillModifier, spellSaveDc,
  validateBackgroundBonus, validatePointBuy, validateRolledScores, validateStandardArray, applyBonuses, carryingCapacity,
} from "../rules";
import { expendSlot, maxSpellLevel, restoreSlots, scaleSpellDice, spellSlotsFor, SpellSlotError } from "../spellcasting";

const scores = (str: number, dex: number, con: number, int: number, wis: number, cha: number) => ({ str, dex, con, int, wis, cha });

describe("yetenek değiştiricileri", () => {
  it.each([[1, -5], [8, -1], [9, -1], [10, 0], [11, 0], [12, 1], [15, 2], [20, 5], [30, 10]])("%i → %i", (s, m) => {
    expect(abilityModifier(s)).toBe(m);
  });
});

describe("yeterlilik bonusu", () => {
  it.each([[1, 2], [4, 2], [5, 3], [8, 3], [9, 4], [13, 5], [17, 6], [20, 6]])("seviye %i → +%i", (l, pb) => {
    expect(proficiencyBonus(l)).toBe(pb);
  });
  it("geçersiz seviyeyi reddeder", () => {
    expect(() => proficiencyBonus(0)).toThrow();
    expect(() => proficiencyBonus(21)).toThrow();
  });
});

describe("XP ve seviye", () => {
  it("XP eşiklerini uygular", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(299)).toBe(1);
    expect(levelForXp(300)).toBe(2);
    expect(levelForXp(6500)).toBe(5);
    expect(levelForXp(355000)).toBe(20);
  });
});

describe("yetenek puanı yöntemleri", () => {
  it("standart diziyi doğrular", () => {
    expect(validateStandardArray(scores(15, 14, 13, 12, 10, 8)).ok).toBe(true);
    expect(validateStandardArray(scores(8, 10, 12, 13, 14, 15)).ok).toBe(true);
    expect(validateStandardArray(scores(15, 15, 13, 12, 10, 8)).ok).toBe(false);
  });
  it("point buy maliyetini hesaplar ve bütçeyi uygular", () => {
    expect(pointBuyCost(scores(15, 15, 15, 8, 8, 8))).toBe(27);
    expect(validatePointBuy(scores(15, 15, 15, 8, 8, 8)).ok).toBe(true);
    expect(validatePointBuy(scores(15, 15, 15, 9, 8, 8)).ok).toBe(false);
    expect(validatePointBuy(scores(16, 8, 8, 8, 8, 8)).ok).toBe(false);
    expect(validatePointBuy(scores(7, 8, 8, 8, 8, 8)).ok).toBe(false);
  });
  it("zar havuzunu eşleştirir", () => {
    expect(validateRolledScores(scores(16, 12, 11, 9, 14, 7), [7, 9, 11, 12, 14, 16]).ok).toBe(true);
    expect(validateRolledScores(scores(18, 12, 11, 9, 14, 7), [7, 9, 11, 12, 14, 16]).ok).toBe(false);
  });
  it("geçmiş artışlarını 2024 kuralına göre doğrular", () => {
    const allowed = ["str", "dex", "con"] as const;
    expect(validateBackgroundBonus({ str: 2, con: 1 }, allowed).ok).toBe(true);
    expect(validateBackgroundBonus({ str: 1, dex: 1, con: 1 }, allowed).ok).toBe(true);
    expect(validateBackgroundBonus({ str: 3 }, allowed).ok).toBe(false);
    expect(validateBackgroundBonus({ int: 2, con: 1 }, allowed).ok).toBe(false);
    expect(validateBackgroundBonus({ str: 2, dex: 2 }, allowed).ok).toBe(false);
  });
  it("artışlar 20'yi aşamaz", () => {
    expect(applyBonuses(scores(19, 10, 10, 10, 10, 10), { str: 2 }).str).toBe(20);
  });
});

describe("can puanı", () => {
  it("1. seviye: zar maksimumu + Day", () => {
    expect(maxHitPoints(10, 1, 2)).toBe(12);
    expect(maxHitPoints(6, 1, -1)).toBe(5);
  });
  it("sonraki seviyeler sabit ortalama kullanır", () => {
    expect(maxHitPoints(10, 5, 2)).toBe(12 + 4 * 8);
    expect(maxHitPoints(12, 3, 3)).toBe(15 + 2 * 10);
  });
  it("seviye başına en az 1 CP", () => {
    expect(maxHitPoints(6, 2, -5)).toBe(1 + 1);
  });
  it("Cüce Sağlamlığı her seviye +1", () => {
    expect(maxHitPoints(8, 3, 1, 1)).toBe(9 + 2 * 6 + 3);
  });
});

describe("zırh sınıfı", () => {
  it("zırhsız 10 + Çev", () => {
    expect(armorClass({ dexMod: 3 }).ac).toBe(13);
  });
  it("orta zırh Çev'i 2 ile sınırlar", () => {
    expect(armorClass({ dexMod: 4, armor: { baseAc: 13, category: "medium", dexCap: 2 } }).ac).toBe(15);
  });
  it("ağır zırh Çev'i yok sayar, kalkan +2", () => {
    expect(armorClass({ dexMod: 3, armor: { baseAc: 16, category: "heavy", dexCap: 0 }, shield: true }).ac).toBe(18);
  });
  it("Barbar zırhsız savunma kalkanla çalışır", () => {
    expect(armorClass({ dexMod: 2, unarmoredDefenseMod: 3, shield: true }).ac).toBe(17);
  });
  it("Keşiş zırhsız savunma kalkanla çalışmaz", () => {
    expect(armorClass({ dexMod: 3, unarmoredDefenseMod: 2, shield: true, unarmoredAllowsShield: false }).ac).toBe(15);
    expect(armorClass({ dexMod: 3, unarmoredDefenseMod: 2 }).ac).toBe(15);
  });
});

describe("beceri ve büyü değerleri", () => {
  it("yeterlilik, uzmanlık ve yarım yeterlilik", () => {
    expect(skillModifier({ abilityScore: 14, proficient: false, level: 1 })).toBe(2);
    expect(skillModifier({ abilityScore: 14, proficient: true, level: 1 })).toBe(4);
    expect(skillModifier({ abilityScore: 14, proficient: true, expertise: true, level: 5 })).toBe(8);
    expect(skillModifier({ abilityScore: 14, proficient: false, halfProficiency: true, level: 5 })).toBe(3);
  });
  it("büyü kurtarma KS", () => {
    expect(spellSaveDc(16, 1)).toBe(13);
    expect(spellSaveDc(20, 17)).toBe(19);
  });
  it("taşıma kapasitesi", () => {
    expect(carryingCapacity(15, "Medium")).toBe(225);
    expect(carryingCapacity(10, "Tiny")).toBe(75);
  });
});

describe("büyü yuvaları", () => {
  it("tam büyücü", () => {
    expect(spellSlotsFor("full", 1)).toEqual([{ slotLevel: 1, max: 2, isPact: false }]);
    expect(spellSlotsFor("full", 5).map((s) => s.max)).toEqual([4, 3, 2]);
    expect(spellSlotsFor("full", 20).map((s) => s.max)).toEqual([4, 3, 3, 3, 3, 2, 2, 1, 1]);
  });
  it("yarı büyücü (2024: 1. seviyeden itibaren)", () => {
    expect(spellSlotsFor("half", 1)).toEqual([{ slotLevel: 1, max: 2, isPact: false }]);
    expect(spellSlotsFor("half", 5).map((s) => s.max)).toEqual([4, 2]);
  });
  it("anlaşma büyüsü", () => {
    expect(spellSlotsFor("pact", 1)).toEqual([{ slotLevel: 1, max: 1, isPact: true }]);
    expect(spellSlotsFor("pact", 5)).toEqual([{ slotLevel: 3, max: 2, isPact: true }]);
    expect(spellSlotsFor("pact", 11)).toEqual([{ slotLevel: 5, max: 3, isPact: true }]);
  });
  it("büyü kullanmayan sınıf", () => {
    expect(spellSlotsFor("none", 10)).toEqual([]);
    expect(maxSpellLevel("full", 5)).toBe(3);
  });
  it("yuva harcama ve yenileme", () => {
    const slots = [{ slotLevel: 1, max: 2, used: 0, isPact: false }];
    const a = expendSlot(slots, 1);
    const b = expendSlot(a, 1);
    expect(b[0].used).toBe(2);
    expect(() => expendSlot(b, 1)).toThrow(SpellSlotError);
    expect(restoreSlots(b, "short")[0].used).toBe(2);
    expect(restoreSlots(b, "long")[0].used).toBe(0);
    expect(restoreSlots([{ slotLevel: 1, max: 1, used: 1, isPact: true }], "short")[0].used).toBe(0);
  });
  it("cantrip ve yuva ölçeklemesi", () => {
    expect(scaleSpellDice("1d10", { kind: "cantrip" }, { characterLevel: 5, spellLevel: 0 })).toBe("2d10");
    expect(scaleSpellDice("1d10", { kind: "cantrip" }, { characterLevel: 17, spellLevel: 0 })).toBe("4d10");
    expect(scaleSpellDice("8d6", { kind: "slot", dicePerLevel: "1d6" }, { characterLevel: 5, spellLevel: 3, slotLevel: 5 })).toBe("10d6");
    expect(scaleSpellDice("2d8", { kind: "slot", dicePerLevel: "2d8" }, { characterLevel: 1, spellLevel: 1, slotLevel: 2 })).toBe("4d8");
  });
});
