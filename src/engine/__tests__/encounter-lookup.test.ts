import { describe, expect, it } from "vitest";
import type { MonsterDef } from "@/content/srd/monsters";
import { CR_VALUES, MONSTER_BY_KEY, damageMonster, encounterDifficulty, encounterXp, formatCr, instantiateMonsters, monsterSaveModifier, xpForCr } from "../encounter";

const golem: MonsterDef = {
  ...MONSTER_BY_KEY.skeleton, key: "hb-0123456789ab", name: "Taş Bekçi", cr: 2, xp: 450, homebrew: true,
  resistances: ["slashing"], savingThrows: { con: 6 },
};
const lookup = { ...MONSTER_BY_KEY, [golem.key]: golem };

describe("Meydan Okuma ve XP", () => {
  it("SRD tablosu", () => {
    expect(xpForCr(0.25)).toBe(50);
    expect(xpForCr(2)).toBe(450);
    expect(xpForCr(30)).toBe(155000);
    expect(xpForCr(0.3)).toBeNull();
  });
  it("kesirli MO biçimi", () => {
    expect(formatCr(0.125)).toBe("1/8");
    expect(formatCr(0.5)).toBe("1/2");
    expect(formatCr(5)).toBe("5");
    expect(CR_VALUES[0]).toBe(0);
  });
});

describe("homebrew canavar araması", () => {
  it("varsayılan arama homebrew canavarı tanımaz; birleşik arama tanır", () => {
    expect(() => instantiateMonsters([{ key: golem.key, count: 1 }])).toThrow();
    const r = instantiateMonsters([{ key: golem.key, count: 2 }], lookup);
    expect(r.map((x) => x.name)).toEqual(["Taş Bekçi 1", "Taş Bekçi 2"]);
  });
  it("XP ve zorluk homebrew tanımını kullanır", () => {
    expect(encounterXp([{ refId: golem.key }, { refId: "wolf" }], lookup)).toBe(500);
    expect(encounterDifficulty([{ key: golem.key, count: 1 }], 1, 1, lookup).rating).toBe("deadly");
    expect(encounterDifficulty([{ key: golem.key, count: 1 }], 10, 1, lookup).rating).toBe("trivial");
  });
  it("dirençler hasarı yarıya indirir; kurtarma bonusu kullanılır", () => {
    expect(damageMonster(golem, 13, 8, "slashing")).toMatchObject({ hp: 9, applied: 4 });
    expect(damageMonster(golem, 13, 8, "piercing")).toMatchObject({ hp: 5 });
    expect(monsterSaveModifier(golem, "con")).toBe(6);
    expect(monsterSaveModifier(golem, "str")).toBe(0);
  });
});
