// Eskizlerin sunucu tarafında hatasız çizildiğini ve geçerli SVG ürettiğini doğrular.
import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SketchSvg } from "../SketchFrame";
import { SceneDrawing, SCENE_H, SCENE_W } from "../scenes";
import { CharacterSketch } from "../CharacterSketch";
import { MonsterSketch, monsterSketchKind } from "../MonsterSketch";
import { wrapText } from "@/components/character/CharacterCard";
import { ENDING_SKETCH, SCENE_SKETCH_GROUPS } from "@/content/sketches";
import { SCENE_SKETCHES, isSceneSketch, type SceneSketchKey } from "@/content/sketches";
import { KARACAM_DEGIRMENI } from "@/content/adventures/karacam-degirmeni";

const scene = (name: SceneSketchKey) => renderToStaticMarkup(h(SketchSvg, { width: SCENE_W, height: SCENE_H, label: name }, h(SceneDrawing, { name })));

describe("sahne eskizleri", () => {
  it.each(Object.keys(SCENE_SKETCHES) as SceneSketchKey[])("%s çizilir", (name) => {
    const svg = scene(name);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain(`aria-label="${name}"`);
    expect(svg).not.toContain("NaN");
    expect((svg.match(/<path/g) ?? []).length).toBeGreaterThan(10);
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
    expect(illustrated.map((s) => s.id)).toEqual(expect.arrayContaining(["koy", "kurt-saldirisi", "degirmen-onu", "esir", "mahzen-kapisi", "kript", "zafer"]));
    expect(illustrated.length).toBeLessThan(KARACAM_DEGIRMENI.scenes.length / 2);
    for (const s of illustrated) expect(isSceneSketch(s.illustration)).toBe(true);
  });
});

describe("eskiz kataloğu", () => {
  it("her eskiz tam olarak bir grupta; son ekranı çizimleri katalogda", () => {
    const grouped = SCENE_SKETCH_GROUPS.flatMap((g) => g.keys);
    expect([...grouped].sort()).toEqual(Object.keys(SCENE_SKETCHES).sort());
    for (const k of Object.values(ENDING_SKETCH)) expect(isSceneSketch(k)).toBe(true);
  });
});

describe("canavar eskizi", () => {
  it("anahtar ve türden çizim seçer", () => {
    expect(monsterSketchKind("wolf")).toBe("wolf");
    expect(monsterSketchKind("skeleton")).toBe("skeleton");
    expect(monsterSketchKind("zombie")).toBe("zombie");
    expect(monsterSketchKind("goblin-warrior", "Peri (Goblinoid)")).toBe("goblin");
    expect(monsterSketchKind("bandit")).toBe("bandit");
    expect(monsterSketchKind("kemik-sovalyesi", "Ölümsüz")).toBe("skeleton");
    expect(monsterSketchKind("dag-ayisi", "Canavar")).toBe("wolf");
    expect(monsterSketchKind("koy-muhafizi", "İnsansı")).toBe("bandit");
    expect(monsterSketchKind("bilinmez-sey", "Sapkın")).toBe("shadow");
  });

  it.each(["wolf", "skeleton", "zombie", "goblin-warrior", "bandit", "ozel"])("%s çizilir", (k) => {
    const svg = renderToStaticMarkup(h(MonsterSketch, { monsterKey: k, type: "", name: k }));
    expect(svg).toContain(`${k} — eskiz`);
    expect(svg).not.toContain("NaN");
  });
});

describe("karakter kartı", () => {
  it("metni satırlara böler, sığmayanı üç noktayla keser", () => {
    expect(wrapText("kısa metin", 20, 2)).toEqual(["kısa metin"]);
    const long = wrapText("bir iki üç dört beş altı yedi sekiz dokuz on on bir on iki", 12, 2);
    expect(long).toHaveLength(2);
    expect(long[1].endsWith("…")).toBe(true);
    for (const l of long) expect(l.length).toBeLessThanOrEqual(13);
    expect(wrapText("", 10, 2)).toEqual([]);
  });
});

describe("karakter eskizi", () => {
  it("özenli çizim yakın kadraj kullanır ve daha çok ayrıntı içerir", () => {
    const c = { name: "Ayla", speciesKey: "human", classKey: "fighter", hair: "uzun kızıl", eyes: "yeşil" };
    const plain = renderToStaticMarkup(h(CharacterSketch, { character: c }));
    const fine = renderToStaticMarkup(h(CharacterSketch, { character: c, detail: true }));
    expect(plain).toContain('viewBox="0 0 120 150"');
    expect(fine).toContain('viewBox="16 12 88 110"');
    expect(fine.length).toBeGreaterThan(plain.length);
    expect(fine).not.toContain("NaN");
  });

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
