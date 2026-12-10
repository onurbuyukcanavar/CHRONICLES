import { describe, expect, it } from "vitest";
import { defaultPos, nodeAt } from "../SceneGraph";

describe("sahne grafiği bırakma hedefi", () => {
  const positions = new Map([
    ["a", { x: 0, y: 0 }],
    ["b", { x: 300, y: 100 }],
  ]);
  it("noktanın üstündeki kutuyu bulur (kenarlar dahil)", () => {
    expect(nodeAt(positions, 10, 10)).toBe("a");
    expect(nodeAt(positions, 168, 52)).toBe("a");
    expect(nodeAt(positions, 350, 120)).toBe("b");
  });
  it("boşlukta null döner", () => {
    expect(nodeAt(positions, 200, 30)).toBeNull();
    expect(nodeAt(positions, 300, 160)).toBeNull();
  });
  it("varsayılan yerleşim dört sütunlu ızgaradır", () => {
    expect(defaultPos(0)).toEqual({ x: 40, y: 40 });
    expect(defaultPos(5)).toEqual({ x: 260, y: 150 });
  });
});
