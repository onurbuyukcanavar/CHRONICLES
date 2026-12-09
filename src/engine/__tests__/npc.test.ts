import { describe, expect, it } from "vitest";
import { attitudeOf, baseAttitude, clampAttitude, ATTITUDES } from "../npc";

describe("NPC tutumu", () => {
  it("varsayılan tutumun başlangıç değeri aynı etikete döner", () => {
    for (const a of ATTITUDES) expect(attitudeOf(baseAttitude(a))).toBe(a);
    expect(baseAttitude("bilinmeyen")).toBe(0);
  });
  it("değişimler sınırlanır ve etiketi kaydırır", () => {
    expect(clampAttitude(250)).toBe(100);
    expect(clampAttitude(-101)).toBe(-100);
    expect(attitudeOf(baseAttitude("neutral") + 20)).toBe("friendly");
    expect(attitudeOf(baseAttitude("friendly") - 40)).toBe("neutral");
    expect(attitudeOf(-100)).toBe("hostile");
  });
});
