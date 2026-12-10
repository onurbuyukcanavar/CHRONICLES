import { describe, expect, it } from "vitest";
import { portraitFeatures, type PortraitInput } from "../portrait";

const base: PortraitInput = { name: "Deneme", speciesKey: "human", classKey: "fighter" };
const f = (o: Partial<PortraitInput>) => portraitFeatures({ ...base, ...o });

describe("saç", () => {
  it("uzunluk ve biçim Türkçe anahtar sözcüklerden okunur", () => {
    expect(f({ hair: "uzun kızıl, örgülü" })).toMatchObject({ hairLength: "long", hairStyle: "braid", hairColor: "#b2552e" });
    expect(f({ hair: "kısa siyah" })).toMatchObject({ hairLength: "short", hairColor: "#2a2420" });
    expect(f({ hair: "Omuz hizasında kestane" })).toMatchObject({ hairLength: "medium", hairColor: "#6b4a2e" });
    expect(f({ hair: "sarı at kuyruğu" }).hairStyle).toBe("ponytail");
    expect(f({ hair: "beyaz topuz" })).toMatchObject({ hairStyle: "bun", hairColor: null });
    expect(f({ hair: "kıvırcık" }).hairStyle).toBe("curly");
    expect(f({ hair: "dağınık" }).hairStyle).toBe("messy");
  });

  it("kel ve saçsız türler saç çizmez", () => {
    expect(f({ hair: "kel" })).toMatchObject({ hairLength: "none", hairStyle: "plain" });
    expect(f({ appearance: "Kafası tıraşlı bir keşiş" }).hairLength).toBe("none");
    expect(f({ speciesKey: "dragonborn", hair: "uzun siyah" }).hairLength).toBe("none");
    expect(f({ speciesKey: "goliath" }).hairLength).toBe("none");
  });

  it("örgü ve at kuyruğu kısa saçı en az orta uzunluğa çeker", () => {
    expect(f({ hair: "kısa at kuyruğu" }).hairLength).toBe("medium");
  });

  it("yaşlı karakterin renksiz saçı kırlaşır", () => {
    expect(f({ age: "70" }).hairColor).toBe("#8d8a82");
    expect(f({ age: "70", hair: "kızıl" }).hairColor).toBe("#b2552e");
  });
});

describe("sakal ve bıyık", () => {
  it("olumsuz ifadeler olumluyu ezer", () => {
    expect(f({ appearance: "sakalsız, bıyıksız" })).toMatchObject({ beard: "none", mustache: false });
    expect(f({ speciesKey: "dwarf", appearance: "sakalsız bir cüce" }).beard).toBe("none");
  });

  it("türler ve nitelemeler", () => {
    expect(f({ speciesKey: "dwarf" }).beard).toBe("long");
    expect(f({ distinguishingMarks: "örgülü sakal" }).beard).toBe("braided");
    expect(f({ distinguishingMarks: "kirli sakal" }).beard).toBe("stubble");
    expect(f({ appearance: "gür sakal" }).beard).toBe("long");
    expect(f({ appearance: "sakallı" }).beard).toBe("short");
    expect(f({ appearance: "ince bıyık" }).mustache).toBe(true);
    expect(f({ speciesKey: "dragonborn", appearance: "sakal" }).beard).toBe("none");
  });
});

describe("renkler, yaş ve yapı", () => {
  it("göz ve ten renkleri", () => {
    expect(f({ eyes: "Mavi" }).eyeColor).toBe("#4f7ea8");
    expect(f({ eyes: "ela" }).eyeColor).toBe("#8a7a3a");
    expect(f({ eyes: "bilinmez" }).eyeColor).toBeNull();
    expect(f({ skin: "esmer" }).skinColor).toBe("#b98a62");
    expect(f({ skin: "açık" }).skinColor).toBe("#f0d2b6");
  });

  it("tür varsayılan tenleri ve ejderha soyu", () => {
    expect(f({ speciesKey: "tiefling" }).skinColor).toBe("#c0604c");
    expect(f({ speciesKey: "dragonborn", speciesOption: "blue" }).skinColor).toBe("#4f7ea8");
    expect(f({ speciesKey: "dragonborn", speciesOption: "blue", skin: "yeşil" }).skinColor).toBe("#8aa070");
  });

  it("yaşlılık türün ömrüne göre", () => {
    expect(f({ age: "60" }).old).toBe(true);
    expect(f({ age: "60", speciesKey: "elf" }).old).toBe(false);
    expect(f({ age: "500", speciesKey: "elf" }).old).toBe(true);
    expect(f({ appearance: "yaşlı bir avcı" }).old).toBe(true);
    expect(f({ age: "yirmili yaşlarında" }).old).toBe(false);
  });

  it("yapı: tür varsayılanı ve açıklamadan", () => {
    expect(f({ speciesKey: "goliath" }).build).toBe("broad");
    expect(f({ speciesKey: "elf" }).build).toBe("slim");
    expect(f({ height: "uzun boylu, iri" }).build).toBe("broad");
    expect(f({ speciesKey: "orc", appearance: "zayıf ve ince" }).build).toBe("slim");
  });
});

describe("işaretler ve donanım", () => {
  it("ayırt edici özellikler", () => {
    const x = f({ distinguishingMarks: "yanağında yara izi, boynunda dövme, çiller, sol kulağında küpe, gözlük, göz bandı" });
    expect(x).toMatchObject({ scar: true, tattoo: true, freckles: true, earring: true, glasses: true, eyepatch: true });
    expect(f({ appearance: "denizci" })).toMatchObject({ scar: false, tattoo: false });
  });

  it("boynuz ve kapüşon", () => {
    expect(f({ speciesKey: "tiefling" }).horns).toBe(true);
    expect(f({ appearance: "kapüşonlu pelerin" }).hood).toBe(true);
    expect(f({ hair: "kısa", classKey: "rogue" }).hood).toBe(false); // saç tarif edildiyse kapüşon uydurulmaz
  });

  it("sınıf donanımı", () => {
    expect(f({ classKey: "barbarian" }).gear).toBe("fur");
    expect(f({ classKey: "paladin" }).gear).toBe("plate");
    expect(f({ classKey: "ranger" }).gear).toBe("ranger");
    expect(f({ classKey: "wizard" }).gear).toBe("robe");
    expect(f({ classKey: null }).gear).toBe("robe");
  });

  it("bilinmeyen tür insana düşer", () => {
    expect(f({ speciesKey: "aarakocra" }).species).toBe("human");
  });
});

describe("kararlılık", () => {
  it("aynı karakter her zaman aynı eskizi alır; tohum addan gelir (sihirbaz ve sayfa aynı)", () => {
    const a = f({ name: "Ayla", hair: "kısa" });
    expect(f({ name: "Ayla", hair: "kısa" })).toEqual(a);
    expect(f({ name: "  ayla ", id: "cuid123", hair: "kısa" })).toEqual(a);
    expect(f({ name: "Bora", hair: "kısa" }).seed).not.toBe(a.seed);
  });

  it("kişisel farklar makul aralıkta", () => {
    for (const name of ["A", "B", "C", "D", "E", "F"]) {
      const x = f({ name });
      expect(x.jaw).toBeGreaterThanOrEqual(0.9);
      expect(x.jaw).toBeLessThanOrEqual(1.1);
      expect(Math.abs(x.brow)).toBeLessThanOrEqual(1);
    }
  });
});
