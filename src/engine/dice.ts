// DICE ENGINE — deterministik, test edilebilir zar motoru.
// Rastgelelik kaynağı enjekte edilir: sunucuda kriptografik RNG, testlerde sabit dizi.

export const DIE_SIDES = [4, 6, 8, 10, 12, 20, 100] as const;
export type DieSides = (typeof DIE_SIDES)[number];

/** [1, sides] aralığında tam sayı döndüren rastgelelik kaynağı. */
export type Rng = (sides: number) => number;

export type AdvantageMode = "none" | "advantage" | "disadvantage";

export interface DiceTerm {
  count: number;
  sides: number;
  /** "kh1" = en yüksek 1'i tut, "kl1" = en düşük 1'i tut, "dl1" = en düşüğü at */
  keep?: { mode: "kh" | "kl" | "dl"; n: number };
  sign: 1 | -1;
}

export interface ParsedNotation {
  terms: DiceTerm[];
  modifier: number;
}

export interface TermResult {
  sides: number;
  sign: 1 | -1;
  results: number[];
  kept: number[];
}

export interface RollResult {
  notation: string;
  terms: TermResult[];
  modifier: number;
  total: number;
}

export class DiceNotationError extends Error {}

/** Sıradan bir seçim dizisinden RNG oluşturur (testler için). */
export function sequenceRng(values: number[]): Rng {
  let i = 0;
  return (sides: number) => {
    if (i >= values.length) throw new Error("sequenceRng: değerler tükendi");
    const v = values[i++];
    if (v < 1 || v > sides) throw new Error(`sequenceRng: ${v} değeri d${sides} için geçersiz`);
    return v;
  };
}

/** Math.random tabanlı RNG — yalnızca istemci önizlemeleri için. Gerçek atışlar sunucuda yapılır. */
export const mathRng: Rng = (sides) => Math.floor(Math.random() * sides) + 1;

const TERM_RE = /^(\d*)d(\d+|%)(?:(kh|kl|dl)(\d+))?$/i;

/**
 * Zar notasyonunu ayrıştırır: "1d20+5", "2d6 + 1d4 - 1", "4d6dl1", "2d20kh1", "d%".
 */
export function parseNotation(input: string): ParsedNotation {
  const cleaned = input.replace(/\s+/g, "").toLowerCase();
  if (!cleaned) throw new DiceNotationError("Boş zar ifadesi");
  if (cleaned.length > 64) throw new DiceNotationError("Zar ifadesi çok uzun");
  const parts = cleaned.match(/[+-]?[^+-]+/g);
  if (!parts) throw new DiceNotationError(`Geçersiz zar ifadesi: ${input}`);

  const terms: DiceTerm[] = [];
  let modifier = 0;
  for (const raw of parts) {
    const sign: 1 | -1 = raw.startsWith("-") ? -1 : 1;
    const body = raw.replace(/^[+-]/, "");
    if (/^\d+$/.test(body)) {
      modifier += sign * parseInt(body, 10);
      continue;
    }
    const m = body.match(TERM_RE);
    if (!m) throw new DiceNotationError(`Geçersiz zar terimi: ${raw}`);
    const count = m[1] ? parseInt(m[1], 10) : 1;
    const sides = m[2] === "%" ? 100 : parseInt(m[2], 10);
    if (count < 1 || count > 100) throw new DiceNotationError("Zar sayısı 1-100 arasında olmalı");
    if (sides < 2 || sides > 1000) throw new DiceNotationError("Geçersiz zar yüzü sayısı");
    const term: DiceTerm = { count, sides, sign };
    if (m[3]) {
      const n = parseInt(m[4], 10);
      if (n < 1 || n > count) throw new DiceNotationError("Tutulacak/atılacak zar sayısı geçersiz");
      term.keep = { mode: m[3] as "kh" | "kl" | "dl", n };
    }
    terms.push(term);
  }
  if (terms.length === 0 && parts.length === 0) throw new DiceNotationError("Zar bulunamadı");
  return { terms, modifier };
}

function applyKeep(results: number[], keep?: DiceTerm["keep"]): number[] {
  if (!keep) return [...results];
  const sorted = [...results].sort((a, b) => a - b);
  switch (keep.mode) {
    case "kh":
      return sorted.slice(-keep.n);
    case "kl":
      return sorted.slice(0, keep.n);
    case "dl":
      return sorted.slice(keep.n);
  }
}

export function rollNotation(notation: string, rng: Rng): RollResult {
  const parsed = parseNotation(notation);
  const terms: TermResult[] = parsed.terms.map((t) => {
    const results = Array.from({ length: t.count }, () => rng(t.sides));
    return { sides: t.sides, sign: t.sign, results, kept: applyKeep(results, t.keep) };
  });
  const diceTotal = terms.reduce((s, t) => s + t.sign * t.kept.reduce((a, b) => a + b, 0), 0);
  return { notation, terms, modifier: parsed.modifier, total: diceTotal + parsed.modifier };
}

export interface D20Result {
  rolls: number[];
  natural: number;
  modifier: number;
  total: number;
  mode: AdvantageMode;
  isCritical: boolean;
  isFumble: boolean;
}

/** Avantaj/dezavantaj destekli d20 atışı. */
export function rollD20(modifier: number, mode: AdvantageMode, rng: Rng, critRange = 20): D20Result {
  const first = rng(20);
  const rolls = mode === "none" ? [first] : [first, rng(20)];
  const natural =
    mode === "advantage" ? Math.max(...rolls) : mode === "disadvantage" ? Math.min(...rolls) : first;
  return {
    rolls,
    natural,
    modifier,
    total: natural + modifier,
    mode,
    isCritical: natural >= critRange,
    isFumble: natural === 1,
  };
}

/** Avantaj ve dezavantaj kaynaklarını kurala göre birleştirir: ikisi de varsa birbirini iptal eder. */
export function resolveAdvantage(sources: { advantage?: number; disadvantage?: number }): AdvantageMode {
  const a = (sources.advantage ?? 0) > 0;
  const d = (sources.disadvantage ?? 0) > 0;
  if (a && !d) return "advantage";
  if (d && !a) return "disadvantage";
  return "none";
}

/** Kritik isabette hasar zarları ikiye katlanır (sabit bonus değil). */
export function criticalDamageNotation(notation: string): string {
  const parsed = parseNotation(notation);
  const dice = parsed.terms
    .map((t) => `${t.sign < 0 ? "-" : "+"}${t.count * 2}d${t.sides}`)
    .join("");
  const mod = parsed.modifier === 0 ? "" : parsed.modifier > 0 ? `+${parsed.modifier}` : `${parsed.modifier}`;
  return (dice + mod).replace(/^\+/, "");
}

export function formatModifier(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}
