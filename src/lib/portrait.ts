// Karakter eskizi için görünüş ayrıştırıcısı (saf). Karakterin serbest metin görünüş alanlarından
// (saç, göz, ten, yaş, boy, görünüş, ayırt edici özellikler) Türkçe anahtar sözcüklerle çizim özellikleri çıkarır.
// Bilinmeyen ya da boş alanlar tür ve sınıfa göre makul varsayılanlara düşer; AI kullanılmaz.

import { rng, seedOf } from "./sketch";

export type HairLength = "none" | "short" | "medium" | "long";
export type HairStyle = "plain" | "braid" | "ponytail" | "bun" | "curly" | "messy";
export type BeardKind = "none" | "stubble" | "short" | "long" | "braided";
export type Build = "slim" | "normal" | "broad";
export type Gear = "fur" | "ruff" | "vestment" | "leaf" | "armor" | "wrap" | "plate" | "ranger" | "leather" | "robe";
export type Species = "human" | "elf" | "dwarf" | "halfling" | "gnome" | "orc" | "goliath" | "tiefling" | "dragonborn";

export interface PortraitInput {
  id?: string;
  name: string;
  speciesKey?: string | null;
  speciesOption?: string | null;
  classKey?: string | null;
  age?: string | null;
  height?: string | null;
  hair?: string | null;
  eyes?: string | null;
  skin?: string | null;
  appearance?: string | null;
  distinguishingMarks?: string | null;
  description?: string | null;
}

export interface PortraitFeatures {
  species: Species;
  build: Build;
  hairLength: HairLength;
  hairStyle: HairStyle;
  /** Suluboya tuşu rengi; null = renksiz kurşun kalem */
  hairColor: string | null;
  beard: BeardKind;
  mustache: boolean;
  eyeColor: string | null;
  skinColor: string | null;
  old: boolean;
  scar: boolean;
  tattoo: boolean;
  freckles: boolean;
  eyepatch: boolean;
  earring: boolean;
  glasses: boolean;
  hood: boolean;
  horns: boolean;
  gear: Gear;
  /** Yüzdeki küçük kişisel farklar (aynı karakter için hep aynı) */
  jaw: number;
  eyeGap: number;
  brow: number;
  smile: number;
  seed: number;
}

const SPECIES: readonly Species[] = ["human", "elf", "dwarf", "halfling", "gnome", "orc", "goliath", "tiefling", "dragonborn"];

const GEAR: Record<string, Gear> = {
  barbarian: "fur", bard: "ruff", cleric: "vestment", druid: "leaf", fighter: "armor", monk: "wrap",
  paladin: "plate", ranger: "ranger", rogue: "leather", sorcerer: "robe", warlock: "robe", wizard: "robe",
};

const HAIR_COLORS: [RegExp, string | null][] = [
  [/kızıl|bakır|kırmızı/, "#b2552e"],
  [/sarı|sarışın|altın|lepiska|bal rengi/, "#d4b25a"],
  [/beyaz|bembeyaz|\bak\b/, null],
  [/gri|kır\b|kırçıl|gümüş|kül/, "#8d8a82"],
  [/kestane|kahve|kumral/, "#6b4a2e"],
  [/siyah|simsiyah|kara|koyu/, "#2a2420"],
  [/mavi/, "#4f6f9a"],
  [/yeşil/, "#5d7f4e"],
  [/mor|eflatun/, "#6e4f8a"],
];

const EYE_COLORS: [RegExp, string][] = [
  [/mavi|gök/, "#4f7ea8"],
  [/yeşil|zümrüt/, "#5d8a4e"],
  [/ela/, "#8a7a3a"],
  [/kehribar|altın|sarı/, "#c99a3a"],
  [/gri|gümüş/, "#8d8f90"],
  [/mor|menekşe/, "#7a5a9a"],
  [/kırmızı|kızıl|kan/, "#a8443a"],
  [/kahve|kestane/, "#6b4a2e"],
  [/siyah|kara/, "#2a2420"],
];

const SKIN_COLORS: [RegExp, string][] = [
  [/kırmızı|kızıl|al\b/, "#c0604c"],
  [/mavi/, "#6a86a8"],
  [/yeşil/, "#8aa070"],
  [/gri|kül/, "#9a9a96"],
  [/mor/, "#8a6a9a"],
  [/zeytin/, "#b5a070"],
  [/bronz|yanık|güneş/, "#c08a5a"],
  [/esmer|buğday|kumral/, "#b98a62"],
  [/koyu|siyah|abanoz/, "#7a5338"],
  [/açık|beyaz|solgun|soluk|pembe/, "#f0d2b6"],
];

/** Ejderha soyu rengi (dragonborn için pul tuşu). */
const DRAGON: Record<string, string> = {
  black: "#3a3a3a", blue: "#4f7ea8", brass: "#b8903a", bronze: "#9a6a3a", copper: "#b06a3e",
  gold: "#c9a03a", green: "#5d8a4e", red: "#b0443a", silver: "#9aa0a8", white: "#c8ccd0",
};

const low = (s: string | null | undefined) => (s ?? "").toLocaleLowerCase("tr");
const pick = <T,>(text: string, table: [RegExp, T][]): T | undefined => table.find(([re]) => re.test(text))?.[1];

function ageOld(species: Species, age: string, all: string): boolean {
  if (/yaşlı|ihtiyar|kocamış|buruşuk|ak sakal|ak saç|kır saç/.test(all)) return true;
  const n = Number(age.match(/\d+/)?.[0]);
  if (!Number.isFinite(n) || n <= 0) return false;
  const limit: Record<Species, number> = { human: 55, elf: 450, dwarf: 220, halfling: 90, gnome: 300, orc: 45, goliath: 60, tiefling: 60, dragonborn: 50 };
  return n >= limit[species];
}

export function portraitFeatures(c: PortraitInput): PortraitFeatures {
  const species: Species = (SPECIES as readonly string[]).includes(c.speciesKey ?? "") ? (c.speciesKey as Species) : "human";
  const hair = low(c.hair);
  const look = low([c.appearance, c.description].filter(Boolean).join(" "));
  const marks = low(c.distinguishingMarks);
  const all = [hair, look, marks, low(c.height), low(c.age)].join(" ");
  // Tohum adla belirlenir: sihirbazdaki önizleme ile kaydedilen karakterin eskizi aynı olur.
  const seed = seedOf(c.name.trim().toLocaleLowerCase("tr") || c.id || "");
  const r = rng(seed);

  // saç
  const hairText = `${hair} ${look}`;
  let hairLength: HairLength;
  if (/\bkel\b|saçsız|dazlak|tıraşlı kafa|kafası tıraşlı|kazınmış/.test(hairText)) hairLength = "none";
  else if (/uzun|beline|sırtına|örgü/.test(hair) || /uzun saç|saçları uzun/.test(look)) hairLength = "long";
  else if (/omuz|orta/.test(hairText)) hairLength = "medium";
  else if (/kısa|asker tıraş|kirpi/.test(hairText)) hairLength = "short";
  else hairLength = species === "goliath" || species === "dragonborn" ? "none" : r() < 0.5 ? "short" : "medium";
  if (species === "dragonborn") hairLength = "none";

  let hairStyle: HairStyle = "plain";
  if (/örgü/.test(hair) || /saç(ları)? örgü|örgülü saç/.test(look)) hairStyle = "braid";
  else if (/at kuyruğu|kuyruk/.test(hairText)) hairStyle = "ponytail";
  else if (/topuz|düğüm/.test(hairText)) hairStyle = "bun";
  else if (/kıvırcık|bukle|lüle|dalgalı/.test(hairText) || (species === "halfling" && !hair)) hairStyle = "curly";
  else if (/dağınık|karmakarışık|vahşi|darmadağın/.test(hairText)) hairStyle = "messy";
  if (hairStyle === "braid" || hairStyle === "ponytail") hairLength = hairLength === "short" || hairLength === "none" ? "medium" : hairLength;
  if (hairLength === "none") hairStyle = "plain";

  const old = ageOld(species, low(c.age), all);
  let hairColor = pick(hair, HAIR_COLORS);
  if (hairColor === undefined) hairColor = old ? "#8d8a82" : null;

  // sakal / bıyık
  const beardText = `${hair} ${look} ${marks}`;
  let beard: BeardKind = "none";
  if (/sakalsız|tıraşlı yüz|pürüzsüz yüz|köse/.test(beardText)) beard = "none";
  else if (/örgülü sakal|sakalı örgülü|sakal örgü/.test(beardText)) beard = "braided";
  else if (/kirli sakal|sakal gölgesi|uzamış sakal/.test(beardText)) beard = "stubble";
  else if (/uzun sakal|gür sakal|sakalı uzun|ak sakal|kır sakal|bereketli sakal/.test(beardText)) beard = "long";
  else if (/sakal/.test(beardText)) beard = "short";
  else if (species === "dwarf") beard = "long";
  if (species === "dragonborn") beard = "none";
  const mustache = /bıyık/.test(beardText) && !/bıyıksız/.test(beardText);

  // göz / ten
  const eyeColor = pick(low(c.eyes), EYE_COLORS) ?? null;
  let skinColor = pick(low(c.skin), SKIN_COLORS) ?? null;
  if (!skinColor && species === "dragonborn") skinColor = DRAGON[c.speciesOption ?? ""] ?? "#9a7a5a";
  if (!skinColor && species === "tiefling") skinColor = "#c0604c";
  if (!skinColor && species === "orc") skinColor = "#8aa070";
  if (!skinColor && species === "goliath") skinColor = "#9a9a96";

  // yapı
  const bodyText = `${low(c.height)} ${look}`;
  let build: Build = species === "goliath" || species === "orc" || species === "dwarf" ? "broad" : species === "elf" ? "slim" : "normal";
  if (/iri|geniş omuz|yapılı|kaslı|güçlü|heybetli|tıknaz|ayı gibi/.test(bodyText)) build = "broad";
  else if (/zayıf|ince|narin|cılız|sıska|kemikli/.test(bodyText)) build = "slim";

  const has = (re: RegExp) => re.test(marks) || re.test(look);
  return {
    species, build, hairLength, hairStyle, hairColor, beard, mustache, eyeColor, skinColor, old,
    scar: has(/yara|kesik|yanık izi/),
    tattoo: has(/dövme|damga|desen/) || species === "goliath",
    freckles: has(/çil/),
    eyepatch: has(/göz bandı|göz bağı|tek göz|kör göz/),
    earring: has(/küpe|halka/),
    glasses: has(/gözlük/),
    hood: has(/kapüşon|kukuleta|başlık/) || (!hair && (c.classKey === "rogue" || c.classKey === "ranger") && r() < 0.5),
    horns: species === "tiefling" || species === "dragonborn" || has(/boynuz/),
    gear: GEAR[c.classKey ?? ""] ?? "robe",
    jaw: 0.9 + r() * 0.2,
    eyeGap: 0.92 + r() * 0.16,
    brow: (r() - 0.5) * 2,
    smile: (r() - 0.4) * 2,
    seed,
  };
}
