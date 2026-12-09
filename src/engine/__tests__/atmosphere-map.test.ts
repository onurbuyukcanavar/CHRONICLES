import { describe, expect, it } from "vitest";
import { normalizeAtmosphere, soundProfileFor, visualTheme } from "../atmosphere";
import { fogRadius, playerMapView, raiseLevel, type WorldMapData } from "../map";

describe("atmosfer motoru", () => {
  it("bilinmeyen/serbest değerleri güvenli varsayılana indirger", () => {
    const a = normalizeAtmosphere({ mood: "??", lighting: "x", timeOfDay: "teatime", weather: "hafif çisenti" });
    expect(a).toMatchObject({ mood: "calm", lighting: "dim", timeOfDay: "noon", weather: "clear", temperature: "mild", locationKind: null });
  });

  it("yağmurlu gece ile güneşli şehir meydanı farklı görünür", () => {
    const rainyNight = visualTheme({ mood: "somber", lighting: "dark", timeOfDay: "night", weather: "rain", locationKind: "city" });
    const sunnySquare = visualTheme({ mood: "festive", lighting: "bright", timeOfDay: "noon", weather: "clear", locationKind: "city" });
    expect(rainyNight.particles).toBe("rain");
    expect(rainyNight.vignette).toBeGreaterThan(sunnySquare.vignette);
    expect(rainyNight.sky).not.toBe(sunnySquare.sky);
    expect(visualTheme({ mood: "tense", lighting: "dim", timeOfDay: "night", weather: "storm" }).lightning).toBe(true);
    expect(visualTheme({ mood: "calm", lighting: "dim", timeOfDay: "dusk", locationKind: "forest" }).particles).toBe("fireflies");
  });

  it("ses profili: açık seçim önceliklidir, savaş her şeyi ezer, yoksa mekân+hava+ruh hâlinden türetilir", () => {
    expect(soundProfileFor({ mood: "calm", lighting: "dim", timeOfDay: "dusk", sound: "tavern" }).key).toBe("tavern");
    expect(soundProfileFor({ mood: "combat", lighting: "dim", timeOfDay: "dusk", sound: "tavern" }).key).toBe("tavern");
    expect(soundProfileFor({ mood: "combat", lighting: "dim", timeOfDay: "dusk" }).music).toBe("battle");
    const p = soundProfileFor({ mood: "eerie", lighting: "dark", timeOfDay: "night", weather: "rain", locationKind: "forest" });
    const kinds = p.layers.map((l) => l.kind);
    expect(kinds).toEqual(expect.arrayContaining(["rain", "forest", "night", "tension"]));
    expect(p.layers.length).toBeLessThanOrEqual(4);
    expect(p.music).toBe("mystery");
    expect(soundProfileFor({ mood: "calm", lighting: "dark", timeOfDay: "night", locationKind: "cave" }).layers[0].kind).toBe("cave");
  });
});

describe("harita görünürlüğü (fog of war)", () => {
  const map: WorldMapData = {
    id: "m", name: "Vadi", kind: "region", width: 1000, height: 800,
    locations: [
      { id: "a", name: "Köy", kind: "village", x: 100, y: 100, summary: "Küçük köy", description: "Ayrıntı", history: "Tarih", secrets: "DM SIRRI", hidden: false },
      { id: "b", name: "Orman", kind: "forest", x: 300, y: 200, summary: "Karanlık orman", description: "Derin", history: null, secrets: null, hidden: false },
      { id: "c", name: "Mahzen", kind: "dungeon", x: 500, y: 300, summary: "Gizli mezarlık", description: "Kemik", history: null, secrets: "Kemikçi burada", hidden: true },
      { id: "d", name: "Uzak Kale", kind: "castle", x: 900, y: 700, summary: "?", hidden: false },
    ],
    links: [
      { id: "ab", from: "a", to: "b", kind: "road", hidden: false },
      { id: "bc", from: "b", to: "c", kind: "secret-passage", hidden: true },
      { id: "ad", from: "a", to: "d", kind: "road", hidden: false },
    ],
  };

  it("bilinmeyen mekânları ve DM sırlarını göstermez; keşfedilmiş düzeyde ayrıntı vermez", () => {
    const v = playerMapView(map, { a: "known", b: "discovered" });
    expect(v.locations.map((l) => l.id)).toEqual(["a", "b"]);
    expect(v.locations[0]).toMatchObject({ level: "known", description: "Ayrıntı", history: "Tarih" });
    expect(v.locations[1]).toMatchObject({ level: "discovered", summary: "Karanlık orman", description: null });
    expect(JSON.stringify(v)).not.toContain("DM SIRRI");
    expect(JSON.stringify(v)).not.toContain("secrets");
    expect(v.links.map((l) => l.id)).toEqual(["ab"]);
  });

  it("gizli mekân yalnızca açıkça keşfedilince görünür; gizli bağlantı asla görünmez", () => {
    expect(playerMapView(map, { a: "known" }).locations.some((l) => l.id === "c")).toBe(false);
    const v = playerMapView(map, { b: "known", c: "discovered" });
    expect(v.locations.map((l) => l.id)).toContain("c");
    expect(JSON.stringify(v)).not.toContain("Kemikçi");
    expect(v.links).toEqual([]);
  });

  it("keşif düzeyi geri gitmez", () => {
    expect(raiseLevel("known", "discovered")).toBe("known");
    expect(raiseLevel(undefined, "discovered")).toBe("discovered");
    expect(raiseLevel("discovered", "known")).toBe("known");
    expect(fogRadius("known", 1000, 800)).toBeGreaterThan(fogRadius("discovered", 1000, 800));
  });
});

describe("hazır dünya şablonları", async () => {
  const { WORLD_TEMPLATES, templateMapData } = await import("@/content/worlds");
  for (const t of Object.values(WORLD_TEMPLATES)) {
    it(`${t.key}: anahtarlar benzersiz, bağlantılar ve koordinatlar geçerli`, () => {
      const keys = new Set(t.locations.map((l) => l.key));
      expect(keys.size).toBe(t.locations.length);
      for (const k of t.links) {
        expect(keys.has(k.from), k.from).toBe(true);
        expect(keys.has(k.to), k.to).toBe(true);
      }
      for (const l of t.locations) {
        expect(l.x).toBeGreaterThanOrEqual(0);
        expect(l.x).toBeLessThanOrEqual(t.map.width);
        expect(l.y).toBeGreaterThanOrEqual(0);
        expect(l.y).toBeLessThanOrEqual(t.map.height);
      }
      // Hiç keşif yokken oyuncu haritası boştur
      expect(playerMapView(templateMapData(t), {}).locations).toEqual([]);
    });
  }
});
