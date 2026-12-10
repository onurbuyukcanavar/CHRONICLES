import { describe, expect, it } from "vitest";
import { ellipse, figureOutline, hatch, pine, rng, seedOf, strokes, wheel, wobble } from "../sketch";

/** Bir path "d" dizesindeki tüm sayı çiftlerini (x, y) çıkarır. */
function coords(d: string): [number, number][] {
  const nums = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) out.push([nums[i], nums[i + 1]]);
  return out;
}

describe("tohumlu rastgelelik", () => {
  it("aynı tohum aynı diziyi verir, farklı tohum farklı", () => {
    const a = rng(42);
    const b = rng(42);
    const c = rng(43);
    const sa = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(sa);
    expect([c(), c(), c()]).not.toEqual(sa);
    for (const v of sa) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThan(1);
  });

  it("seedOf kararlıdır ve metne duyarlıdır", () => {
    expect(seedOf("Ayla")).toBe(seedOf("Ayla"));
    expect(seedOf("Ayla")).not.toBe(seedOf("Ayla "));
    expect(Number.isInteger(seedOf(""))).toBe(true);
  });
});

describe("el çizimi çizgiler", () => {
  it("wobble uçlarda kalır, deterministiktir", () => {
    const d = wobble([[10, 10], [90, 40]], rng(1));
    expect(d.startsWith("M10 10")).toBe(true);
    expect(d.endsWith("L90 40")).toBe(true);
    expect(wobble([[10, 10], [90, 40]], rng(1))).toBe(d);
    expect(wobble([[0, 0]], rng(1))).toBe("");
  });

  it("strokes birden çok geçiş üretir", () => {
    expect(strokes([[0, 0], [50, 0]], rng(2), 3).match(/M/g)).toHaveLength(3);
  });

  it("elips sınırlar içinde kalır", () => {
    const pts = coords(ellipse(50, 50, 20, 10, rng(3), { amp: 0.5 }));
    for (const [x, y] of pts) {
      expect(Math.abs(x - 50)).toBeLessThanOrEqual(22);
      expect(Math.abs(y - 50)).toBeLessThanOrEqual(12);
    }
  });

  it("tarama çizgileri dikdörtgenin içinde kalır ve aralığa göre sayılır", () => {
    const d = hatch(10, 20, 100, 40, rng(4), { gap: 5, angle: 0, amp: 0 });
    for (const [x, y] of coords(d)) {
      expect(x).toBeGreaterThanOrEqual(9.9);
      expect(x).toBeLessThanOrEqual(110.1);
      expect(y).toBeGreaterThanOrEqual(19.9);
      expect(y).toBeLessThanOrEqual(60.1);
    }
    expect(d.match(/M/g)).toHaveLength(8); // 40 / 5
  });

  it("çizim parçaları boş olmayan yollar üretir", () => {
    expect(pine(50, 100, 40, rng(5)).length).toBeGreaterThan(20);
    expect(wheel(50, 50, 20, rng(6)).match(/M/g)!.length).toBeGreaterThanOrEqual(3 + 16);
  });

  it("figür dış hattı ayakları zemine oturtur", () => {
    for (const pose of ["stand", "walk", "kneel"] as const) {
      const ys = figureOutline(100, 150, 1, pose).map(([, y]) => y);
      expect(Math.max(...ys)).toBeLessThanOrEqual(150);
      expect(Math.max(...ys)).toBeGreaterThan(140);
    }
  });
});
