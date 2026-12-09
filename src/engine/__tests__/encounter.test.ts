import { describe, expect, it } from "vitest";
import { sequenceRng } from "../dice";
import {
  advanceTurn, activeCombatant, damageMonster, EncounterError, encounterXp, healthBucket, instantiateMonsters,
  MONSTER_BY_KEY, resolveMonsterAttack, rollInitiativeOrder,
} from "../encounter";

describe("instantiateMonsters", () => {
  it("SRD anahtarlarını numaralı örneklere çevirir", () => {
    const m = instantiateMonsters([{ key: "wolf", count: 2 }, { key: "bandit", count: 1 }]);
    expect(m.map((x) => x.name)).toEqual(["Kurt 1", "Kurt 2", "Haydut"]);
    expect(m[0].def.hp).toBe(11);
  });
  it("SRD dışı canavarı reddeder", () => {
    expect(() => instantiateMonsters([{ key: "ancient-red-dragon", count: 1 }])).toThrow(EncounterError);
  });
  it("karşılaşma boyutunu sınırlar", () => {
    expect(() => instantiateMonsters([{ key: "goblin-warrior", count: 13 }])).toThrow(/en fazla/);
    expect(() => instantiateMonsters([])).toThrow(EncounterError);
  });
});

describe("rollInitiativeOrder", () => {
  it("toplamı büyükten küçüğe sıralar, eşitlikte değiştirici kazanır", () => {
    const order = rollInitiativeOrder(
      [
        { id: "a", dexMod: 1 },
        { id: "b", dexMod: 3 },
        { id: "c", dexMod: 0 },
      ],
      sequenceRng([10, 8, 15]),
    );
    // a: 11, b: 11, c: 15 → c, b (mod 3), a
    expect(order.map((o) => o.id)).toEqual(["c", "b", "a"]);
    expect(order.map((o) => o.initiativeOrder)).toEqual([0, 1, 2]);
  });
  it("avantajda yüksek zarı alır", () => {
    const [o] = rollInitiativeOrder([{ id: "p", dexMod: 2, mode: "advantage" }], sequenceRng([4, 17]));
    expect(o.initiative).toBe(19);
    expect(o.natural).toBe(17);
  });
});

describe("advanceTurn", () => {
  const cs = [
    { id: "x", initiativeOrder: 0, isDefeated: false },
    { id: "y", initiativeOrder: 1, isDefeated: true },
    { id: "z", initiativeOrder: 2, isDefeated: false },
  ];
  it("yere serilmişleri atlar", () => {
    expect(advanceTurn(cs, 0, 1)).toEqual({ turnIndex: 2, round: 1, activeId: "z" });
  });
  it("sıra başa dönünce turu artırır", () => {
    expect(advanceTurn(cs, 2, 1)).toEqual({ turnIndex: 0, round: 2, activeId: "x" });
  });
  it("ayakta kimse yoksa hata verir", () => {
    expect(() => advanceTurn(cs.map((c) => ({ ...c, isDefeated: true })), 0, 1)).toThrow(EncounterError);
  });
  it("activeCombatant sıraya göre bulur", () => {
    expect(activeCombatant([...cs].reverse(), 2)?.id).toBe("z");
  });
});

describe("resolveMonsterAttack", () => {
  const goblin = MONSTER_BY_KEY["goblin-warrior"];
  it("SRD saldırı bonusu ve hasarıyla isabet ettirir", () => {
    // d20=12 +4 = 16 vs ZS 14 → isabet; 1d6=3 +2 = 5
    const r = resolveMonsterAttack(goblin, "Pala", { ac: 14 }, "none", sequenceRng([12, 3]));
    expect(r.attack.hit).toBe(true);
    expect(r.damage).toBe(5);
    expect(r.damageType).toBe("slashing");
  });
  it("direnci uygular", () => {
    const r = resolveMonsterAttack(goblin, "pala", { ac: 10, resistances: ["slashing"] }, "none", sequenceRng([15, 4]));
    expect(r.attack.damage).toBe(6);
    expect(r.damage).toBe(3);
    expect(r.modifiedBy).toBe("resistance");
  });
  it("doğal 20 kritik: zarlar ikiye katlanır", () => {
    const r = resolveMonsterAttack(goblin, "Pala", { ac: 30 }, "none", sequenceRng([20, 1, 1]));
    expect(r.attack.critical).toBe(true);
    expect(r.damage).toBe(4); // 2d6 (1+1) + 2
  });
  it("stat bloğunda olmayan eylemi reddeder", () => {
    expect(() => resolveMonsterAttack(goblin, "Ateş Nefesi", { ac: 10 }, "none", sequenceRng([10]))).toThrow(/Geçerli: Pala, Kısa Yay/);
  });
});

describe("damageMonster", () => {
  it("iskelet ezici hasara zafiyetlidir", () => {
    const r = damageMonster(MONSTER_BY_KEY.skeleton, 13, 5, "bludgeoning");
    expect(r).toMatchObject({ hp: 3, applied: 10, modifiedBy: "vulnerability", defeated: false });
  });
  it("zehir bağışıklığı", () => {
    expect(damageMonster(MONSTER_BY_KEY.zombie, 15, 9, "poison")).toMatchObject({ hp: 15, applied: 0, modifiedBy: "immunity" });
  });
  it("0 CP'de yenilir, CP negatife inmez", () => {
    expect(damageMonster(MONSTER_BY_KEY.wolf, 4, 20, "slashing")).toMatchObject({ hp: 0, applied: 4, defeated: true });
  });
});

describe("healthBucket & XP", () => {
  it("gizli CP yerine kademe döndürür", () => {
    expect(healthBucket(11, 11)).toBe("unhurt");
    expect(healthBucket(8, 11)).toBe("wounded");
    expect(healthBucket(5, 11)).toBe("bloodied");
    expect(healthBucket(2, 11)).toBe("critical");
    expect(healthBucket(0, 11)).toBe("down");
  });
  it("yenilen canavarların SRD XP toplamı", () => {
    expect(encounterXp([{ refId: "wolf" }, { refId: "bandit" }, { refId: "unknown" }])).toBe(75);
  });
});

describe("karşılaşma zorluğu", async () => {
  const { encounterDifficulty, XP_BUDGET_PER_CHARACTER } = await import("../encounter");
  it("bütçe tablosu seviye arttıkça artar", () => {
    for (let l = 2; l <= 20; l++) for (let i = 0; i < 3; i++) expect(XP_BUDGET_PER_CHARACTER[l][i]).toBeGreaterThan(XP_BUDGET_PER_CHARACTER[l - 1][i]);
  });
  it("XP toplamına ve seviyeye göre derecelendirir", () => {
    const wolves = (n: number) => encounterDifficulty([{ key: "wolf", count: n }], 1);
    expect(wolves(1).xp).toBe(50);
    expect(wolves(1).rating).toBe("low");
    expect(wolves(2).rating).toBe("high");
    expect(wolves(3).rating).toBe("deadly");
    expect(encounterDifficulty([{ key: "wolf", count: 3 }], 5).rating).toBe("trivial");
    expect(encounterDifficulty([{ key: "wolf", count: 3 }], 1, 2).rating).toBe("moderate");
  });
});
