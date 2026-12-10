// Eskizlerin sunucu tarafında hatasız çizildiğini ve geçerli SVG ürettiğini doğrular.
import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SketchSvg } from "../SketchFrame";
import { SceneDrawing, SCENE_H, SCENE_W } from "../scenes";
import { CharacterSketch } from "../CharacterSketch";
import { SCENE_SKETCHES, isSceneSketch, type SceneSketchKey } from "@/content/sketches";
import { KARACAM_DEGIRMENI } from "@/content/adventures/karacam-degirmeni";

const scene = (name: SceneSketchKey) => renderToStaticMarkup(h(SketchSvg, { width: SCENE_W, height: SCENE_H, label: name }, h(SceneDrawing, { name })));

describe("sahne eskizleri", () => {
  it.each(Object.keys(SCENE_SKETCHES) as SceneSketchKey[])("%s çizilir", (name) => {
    const svg = scene(name);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain(`aria-label="${name}"`);
    expect(svg).not.toContain("NaN");
    expect((svg.match(/<path/g) ?? []).length).toBeGreaterThan(15);
  });

  it("aynı sahne her zaman aynı çizilir", () => {
    expect(scene("karacam-kript")).toBe(scene("karacam-kript"));
  });

  it("bir sayfadaki iki eskizin filtre kimlikleri çakışmaz", () => {
    const two = renderToStaticMarkup(h("div", null, h(SketchSvg, { width: 10, height: 10, label: "a" }), h(SketchSvg, { width: 10, height: 10, label: "b" })));
    const ids = [...two.matchAll(/<filter id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("isSceneSketch yalnızca katalogdaki anahtarları kabul eder", () => {
    expect(isSceneSketch("karacam-koy")).toBe(true);
    expect(isSceneSketch("toString")).toBe(false);
    expect(isSceneSketch("bilinmeyen")).toBe(false);
    expect(isSceneSketch(42)).toBe(false);
  });

  it("Karaçam Değirmeni vurucu sahnelerde eskiz kullanır, her sahnede değil", () => {
    const illustrated = KARACAM_DEGIRMENI.scenes.filter((s) => s.illustration);
    expect(illustrated.map((s) => s.id)).toEqual(expect.arrayContaining(["koy", "kurt-saldirisi", "degirmen-onu", "kript", "zafer"]));
    expect(illustrated.length).toBeLessThan(KARACAM_DEGIRMENI.scenes.length / 2);
    for (const s of illustrated) expect(isSceneSketch(s.illustration)).toBe(true);
  });
});

describe("karakter eskizi", () => {
  const cases = [
    { name: "Ayla", speciesKey: "human", classKey: "fighter", hair: "uzun kızıl örgülü", eyes: "yeşil", distinguishingMarks: "yara izi, çil" },
    { name: "Thorin", speciesKey: "dwarf", classKey: "cleric", age: "240", distinguishingMarks: "örgülü sakal" },
    { name: "Kaan", speciesKey: "dragonborn", speciesOption: "red", classKey: "paladin" },
    { name: "Nyx", speciesKey: "tiefling", classKey: "warlock", distinguishingMarks: "göz bandı, gözlük, küpe, dövme" },
    { name: "Pip", speciesKey: "halfling", classKey: "rogue", appearance: "kapüşonlu" },
    { name: "Boş" },
  ];

  it.each(cases)("$name çizilir", (c) => {
    const svg = renderToStaticMarkup(h(CharacterSketch, { character: c }));
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain(`${c.name} — karakter eskizi`);
    expect(svg).not.toContain("NaN");
  });

  it("farklı görünüş farklı eskiz, aynı görünüş aynı eskiz", () => {
    const a = renderToStaticMarkup(h(CharacterSketch, { character: cases[0] }));
    expect(renderToStaticMarkup(h(CharacterSketch, { character: { ...cases[0] } }))).toBe(a);
    expect(renderToStaticMarkup(h(CharacterSketch, { character: { ...cases[0], hair: "kel" } }))).not.toBe(a);
  });
});
