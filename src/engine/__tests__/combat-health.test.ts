import { describe, expect, it } from "vitest";
import { sequenceRng } from "../dice";
import { applyDamage, grantTempHp, heal, longRest, rollDeathSave, spendHitDice, type HealthState } from "../health";
import { orderInitiative, resolveAttack, resolveCheck, resolveSaveForDamage } from "../checks";

const hs = (p: Partial<HealthState> = {}): HealthState => ({
  currentHp: 20, maxHp: 20, tempHp: 0, deathSaveSuccesses: 0, deathSaveFailures: 0, isDead: false, isStable: false, ...p,
});

describe("hasar", () => {
  it("önce geçici CP'den düşer", () => {
    const r = applyDamage(hs({ tempHp: 5 }), 8);
    expect(r.state.tempHp).toBe(0);
    expect(r.state.currentHp).toBe(17);
  });
  it("direnç yarıya indirir (aşağı yuvarlar), bağışıklık sıfırlar, zayıflık ikiye katlar", () => {
    expect(applyDamage(hs(), 9, { type: "fire", resistances: ["fire"] }).state.currentHp).toBe(16);
    expect(applyDamage(hs(), 9, { type: "fire", immunities: ["fire"] }).state.currentHp).toBe(20);
    expect(applyDamage(hs(), 5, { type: "fire", vulnerabilities: ["fire"] }).state.currentHp).toBe(10);
  });
  it("0 CP'ye düşürür", () => {
    const r = applyDamage(hs({ currentHp: 5 }), 10);
    expect(r.state.currentHp).toBe(0);
    expect(r.state.isDead).toBe(false);
  });
  it("taşan hasar maksimum CP'ye eşitse anında ölüm", () => {
    expect(applyDamage(hs({ currentHp: 5 }), 25).state.isDead).toBe(true);
    expect(applyDamage(hs({ currentHp: 5 }), 24).state.isDead).toBe(false);
  });
  it("0 CP'deyken hasar ölüm başarısızlığı ekler, kritik iki", () => {
    expect(applyDamage(hs({ currentHp: 0 }), 3).state.deathSaveFailures).toBe(1);
    expect(applyDamage(hs({ currentHp: 0 }), 3, { critical: true }).state.deathSaveFailures).toBe(2);
    expect(applyDamage(hs({ currentHp: 0, deathSaveFailures: 2 }), 3).state.isDead).toBe(true);
  });
  it("negatif hasarı reddeder", () => {
    expect(() => applyDamage(hs(), -1)).toThrow();
  });
});

describe("iyileşme", () => {
  it("maksimumu aşmaz ve ölüm kurtarmalarını sıfırlar", () => {
    const s = heal(hs({ currentHp: 0, deathSaveFailures: 2 }), 50);
    expect(s.currentHp).toBe(20);
    expect(s.deathSaveFailures).toBe(0);
  });
  it("ölüyü iyileştirmez", () => {
    expect(heal(hs({ currentHp: 0, isDead: true }), 5).currentHp).toBe(0);
  });
  it("geçici CP birikmez", () => {
    expect(grantTempHp(hs({ tempHp: 5 }), 3).tempHp).toBe(5);
    expect(grantTempHp(hs({ tempHp: 5 }), 8).tempHp).toBe(8);
  });
});

describe("ölüm kurtarmaları", () => {
  const down = hs({ currentHp: 0 });
  it("20 → 1 CP ile uyanır", () => {
    expect(rollDeathSave(down, sequenceRng([20])).state.currentHp).toBe(1);
  });
  it("1 → iki başarısızlık", () => {
    expect(rollDeathSave(down, sequenceRng([1])).state.deathSaveFailures).toBe(2);
  });
  it("üç başarı → dengelenir", () => {
    const r = rollDeathSave(hs({ currentHp: 0, deathSaveSuccesses: 2 }), sequenceRng([12]));
    expect(r.outcome).toBe("stable");
    expect(r.state.isStable).toBe(true);
  });
  it("üç başarısızlık → ölüm", () => {
    expect(rollDeathSave(hs({ currentHp: 0, deathSaveFailures: 2 }), sequenceRng([5])).state.isDead).toBe(true);
  });
  it("CP > 0 iken atılamaz", () => {
    expect(() => rollDeathSave(hs(), sequenceRng([10]))).toThrow();
  });
});

describe("dinlenme", () => {
  it("Hit Die harcayarak iyileşir", () => {
    const r = spendHitDice(hs({ currentHp: 5 }), { count: 2, hitDie: 10, conMod: 2, available: 3 }, sequenceRng([4, 7]));
    expect(r.healed).toBe(15);
    expect(r.spent).toBe(2);
  });
  it("uzun dinlenme tüm CP'yi ve Hit Die'ları yeniler, bitkinliği azaltır", () => {
    const r = longRest(hs({ currentHp: 3, tempHp: 4 }), 5, 4, 2);
    expect(r.state.currentHp).toBe(20);
    expect(r.state.tempHp).toBe(0);
    expect(r.hitDiceSpent).toBe(0);
    expect(r.exhaustion).toBe(1);
  });
});

describe("kontroller ve saldırılar", () => {
  it("yetenek kontrolünde doğal 20 otomatik başarı değildir (2024)", () => {
    const r = resolveCheck({ modifier: -2, dc: 25 }, sequenceRng([20]));
    expect(r.success).toBe(false);
  });
  it("KS'ye eşit toplam başarılıdır", () => {
    expect(resolveCheck({ modifier: 3, dc: 15 }, sequenceRng([12])).success).toBe(true);
  });
  it("saldırıda doğal 20 kritik isabet, zarlar ikiye katlanır", () => {
    const r = resolveAttack({ attackBonus: 0, targetAc: 30, damage: "1d8+3" }, sequenceRng([20, 5, 6]));
    expect(r.hit).toBe(true);
    expect(r.critical).toBe(true);
    expect(r.damage).toBe(14);
  });
  it("doğal 1 her zaman ıskalar", () => {
    expect(resolveAttack({ attackBonus: 50, targetAc: 5, damage: "1d6" }, sequenceRng([1])).hit).toBe(false);
  });
  it("Gelişmiş Kritik (19-20)", () => {
    expect(resolveAttack({ attackBonus: 0, targetAc: 25, damage: "1d6", critRange: 19 }, sequenceRng([19, 3, 3])).critical).toBe(true);
  });
  it("kurtarmada başarı yarım hasar", () => {
    const r = resolveSaveForDamage({ saveModifier: 5, dc: 13, damage: "8d6", halfOnSave: true }, sequenceRng([10, 3, 3, 3, 3, 3, 3, 3, 4]));
    expect(r.save.success).toBe(true);
    expect(r.fullDamage).toBe(25);
    expect(r.damage).toBe(12);
  });
  it("inisiyatif sıralaması deterministiktir", () => {
    const order = orderInitiative([
      { id: "b", initiative: 15, modifier: 1 },
      { id: "a", initiative: 15, modifier: 3 },
      { id: "c", initiative: 18, modifier: 0 },
    ]);
    expect(order.map((o) => o.id)).toEqual(["c", "a", "b"]);
  });
});
