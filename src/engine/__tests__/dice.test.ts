import { describe, expect, it } from "vitest";
import {
  criticalDamageNotation, DiceNotationError, parseNotation, resolveAdvantage, rollD20, rollNotation, sequenceRng,
} from "../dice";

describe("parseNotation", () => {
  it("basit ifadeleri ayrıştırır", () => {
    expect(parseNotation("1d20+5")).toEqual({ terms: [{ count: 1, sides: 20, sign: 1 }], modifier: 5 });
    expect(parseNotation("d%")).toEqual({ terms: [{ count: 1, sides: 100, sign: 1 }], modifier: 0 });
  });
  it("çoklu terim ve eksi işaretini destekler", () => {
    const p = parseNotation("2d6 + 1d4 - 1");
    expect(p.terms).toHaveLength(2);
    expect(p.modifier).toBe(-1);
  });
  it("keep/drop belirteçlerini ayrıştırır", () => {
    expect(parseNotation("4d6dl1").terms[0].keep).toEqual({ mode: "dl", n: 1 });
    expect(parseNotation("2d20kh1").terms[0].keep).toEqual({ mode: "kh", n: 1 });
  });
  it("geçersiz ifadeleri reddeder", () => {
    expect(() => parseNotation("")).toThrow(DiceNotationError);
    expect(() => parseNotation("abc")).toThrow(DiceNotationError);
    expect(() => parseNotation("1000d6")).toThrow(DiceNotationError);
    expect(() => parseNotation("2d6kh3")).toThrow(DiceNotationError);
  });
});

describe("rollNotation", () => {
  it("toplamı ve değiştiriciyi doğru hesaplar", () => {
    const r = rollNotation("2d6+3", sequenceRng([4, 5]));
    expect(r.total).toBe(12);
    expect(r.terms[0].results).toEqual([4, 5]);
  });
  it("4d6 en düşüğü atar", () => {
    const r = rollNotation("4d6dl1", sequenceRng([1, 6, 3, 5]));
    expect(r.terms[0].kept.sort()).toEqual([3, 5, 6]);
    expect(r.total).toBe(14);
  });
  it("tüm zar türlerini destekler", () => {
    for (const sides of [4, 6, 8, 10, 12, 20, 100]) {
      expect(rollNotation(`1d${sides}`, sequenceRng([sides])).total).toBe(sides);
    }
  });
});

describe("rollD20", () => {
  it("avantajda yükseği alır", () => {
    const r = rollD20(3, "advantage", sequenceRng([7, 15]));
    expect(r.natural).toBe(15);
    expect(r.total).toBe(18);
  });
  it("dezavantajda düşüğü alır", () => {
    expect(rollD20(0, "disadvantage", sequenceRng([7, 15])).natural).toBe(7);
  });
  it("kritik ve fumble tespit eder", () => {
    expect(rollD20(0, "none", sequenceRng([20])).isCritical).toBe(true);
    expect(rollD20(0, "none", sequenceRng([1])).isFumble).toBe(true);
    expect(rollD20(0, "none", sequenceRng([19]), 19).isCritical).toBe(true);
  });
});

describe("avantaj kuralları", () => {
  it("avantaj ve dezavantaj birbirini iptal eder", () => {
    expect(resolveAdvantage({ advantage: 2, disadvantage: 1 })).toBe("none");
    expect(resolveAdvantage({ advantage: 1 })).toBe("advantage");
    expect(resolveAdvantage({ disadvantage: 1 })).toBe("disadvantage");
  });
});

describe("kritik hasar", () => {
  it("zarları ikiye katlar, sabit bonusu katlamaz", () => {
    expect(criticalDamageNotation("1d8+3")).toBe("2d8+3");
    expect(criticalDamageNotation("2d6+1d4")).toBe("4d6+2d4");
  });
});
