// RULES ENGINE — saf, deterministik D&D 2024 kural hesaplamaları.
// Bu dosyadaki hiçbir fonksiyon yan etki üretmez; aynı girdi her zaman aynı çıktıyı verir.
import { ABILITIES, type Ability } from "@/content/srd/core";

export type AbilityScores = Record<Ability, number>;

export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8] as const;
export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_COST: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const MAX_ABILITY_SCORE = 20;

export const XP_THRESHOLDS = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000,
  85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000,
];

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function proficiencyBonus(level: number): number {
  assertLevel(level);
  return 2 + Math.floor((level - 1) / 4);
}

export function levelForXp(xp: number): number {
  if (xp < 0) throw new RangeError("XP negatif olamaz");
  let level = 1;
  for (let i = 0; i < XP_THRESHOLDS.length; i++) if (xp >= XP_THRESHOLDS[i]) level = i + 1;
  return level;
}

export function xpForNextLevel(level: number): number | null {
  assertLevel(level);
  return level >= 20 ? null : XP_THRESHOLDS[level];
}

export function assertLevel(level: number) {
  if (!Number.isInteger(level) || level < 1 || level > 20) throw new RangeError(`Geçersiz seviye: ${level}`);
}

// ─── Yetenek puanı oluşturma yöntemleri ───

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

export function pointBuyCost(scores: AbilityScores): number {
  return ABILITIES.reduce((sum, a) => {
    const cost = POINT_BUY_COST[scores[a]];
    if (cost === undefined) return Number.POSITIVE_INFINITY;
    return sum + cost;
  }, 0);
}

export function validatePointBuy(scores: AbilityScores): ValidationResult {
  const errors: string[] = [];
  for (const a of ABILITIES) {
    const v = scores[a];
    if (!Number.isInteger(v) || v < 8 || v > 15) errors.push(`${a}: Point Buy değerleri 8–15 arasında olmalı`);
  }
  const cost = pointBuyCost(scores);
  if (Number.isFinite(cost) && cost > POINT_BUY_BUDGET) errors.push(`Toplam maliyet ${cost}, bütçe ${POINT_BUY_BUDGET}`);
  return { ok: errors.length === 0, errors };
}

export function validateStandardArray(scores: AbilityScores): ValidationResult {
  const values = ABILITIES.map((a) => scores[a]).sort((x, y) => y - x);
  const expected = [...STANDARD_ARRAY];
  const ok = values.every((v, i) => v === expected[i]);
  return { ok, errors: ok ? [] : ["Standart dizi tam olarak 15, 14, 13, 12, 10, 8 değerlerini bir kez kullanmalı"] };
}

/** Zar yöntemi: sunucuda atılan 6 değer kümesi (her biri 4d6 en düşük atılmış) ile eşleşmeli. */
export function validateRolledScores(scores: AbilityScores, rolledPool: number[]): ValidationResult {
  if (rolledPool.length !== 6) return { ok: false, errors: ["Atılmış 6 değer gerekli"] };
  const a = ABILITIES.map((k) => scores[k]).sort((x, y) => x - y);
  const b = [...rolledPool].sort((x, y) => x - y);
  const ok = a.every((v, i) => v === b[i]);
  return { ok, errors: ok ? [] : ["Yetenek puanları atılan değerlerle eşleşmiyor"] };
}

/**
 * 2024 Background yetenek artışı: background'ın 3 yeteneğinden birine +2 ve diğerine +1,
 * veya üçüne de +1. Sonuç 20'yi aşamaz.
 */
export function validateBackgroundBonus(
  bonus: Partial<Record<Ability, number>>,
  allowed: readonly Ability[],
): ValidationResult {
  const errors: string[] = [];
  const entries = Object.entries(bonus).filter(([, v]) => v && v !== 0) as [Ability, number][];
  for (const [a] of entries) if (!allowed.includes(a)) errors.push(`${a} bu geçmiş için seçilebilir değil`);
  const values = entries.map(([, v]) => v).sort((x, y) => y - x);
  const valid =
    (values.length === 2 && values[0] === 2 && values[1] === 1) ||
    (values.length === 3 && values.every((v) => v === 1));
  if (!valid) errors.push("Artış +2/+1 veya +1/+1/+1 olmalı");
  return { ok: errors.length === 0, errors };
}

export function applyBonuses(base: AbilityScores, ...bonuses: Partial<Record<Ability, number>>[]): AbilityScores {
  const out = { ...base };
  for (const b of bonuses) for (const a of ABILITIES) out[a] = Math.min(MAX_ABILITY_SCORE, out[a] + (b[a] ?? 0));
  return out;
}

// ─── Can Puanı ───

export function averageHitDie(hitDie: number): number {
  return hitDie / 2 + 1;
}

/**
 * 1. seviyede zarın maksimumu + Day; sonraki her seviye için sabit ortalama + Day (seviye başına en az 1).
 * hpPerLevelBonus: Cüce Sağlamlığı, Ejderha Dayanıklılığı vb.
 */
export function maxHitPoints(hitDie: number, level: number, conMod: number, hpPerLevelBonus = 0): number {
  assertLevel(level);
  const first = Math.max(1, hitDie + conMod);
  const rest = (level - 1) * Math.max(1, averageHitDie(hitDie) + conMod);
  return first + rest + hpPerLevelBonus * level;
}

// ─── Zırh Sınıfı ───

export interface ArmorInput {
  baseAc: number;
  category: "light" | "medium" | "heavy";
  dexCap: number | null;
}

export interface AcInput {
  dexMod: number;
  armor?: ArmorInput | null;
  shield?: boolean;
  /** Zırhsız Savunma ikinci yeteneğinin değiştiricisi (Barbar: Day, Keşiş: Bil) */
  unarmoredDefenseMod?: number | null;
  /** Keşiş Zırhsız Savunması kalkanla çalışmaz */
  unarmoredAllowsShield?: boolean;
  bonuses?: number; // Savunma dövüş stili, büyülü eşyalar
}

export function armorClass(input: AcInput): { ac: number; formula: string } {
  const bonus = input.bonuses ?? 0;
  const shield = input.shield ? 2 : 0;
  if (input.armor) {
    const { baseAc, category, dexCap } = input.armor;
    const dex = category === "heavy" ? 0 : dexCap == null ? input.dexMod : Math.min(input.dexMod, dexCap);
    return { ac: baseAc + dex + shield + bonus, formula: `${baseAc} zırh + ${dex} Çev${shield ? " + 2 kalkan" : ""}${bonus ? ` + ${bonus}` : ""}` };
  }
  const base = 10 + input.dexMod;
  if (input.unarmoredDefenseMod != null) {
    const allowShield = input.unarmoredAllowsShield ?? true;
    if (!input.shield || allowShield) {
      const ac = base + input.unarmoredDefenseMod + shield + bonus;
      return { ac, formula: `10 + Çev + Zırhsız Savunma${shield ? " + 2 kalkan" : ""}` };
    }
  }
  return { ac: base + shield + bonus, formula: `10 + Çev${shield ? " + 2 kalkan" : ""}` };
}

// ─── Kontroller ───

export function skillModifier(opts: {
  abilityScore: number;
  proficient: boolean;
  expertise?: boolean;
  halfProficiency?: boolean; // Her İşin Ustası
  level: number;
}): number {
  const pb = proficiencyBonus(opts.level);
  const mod = abilityModifier(opts.abilityScore);
  if (opts.expertise) return mod + pb * 2;
  if (opts.proficient) return mod + pb;
  if (opts.halfProficiency) return mod + Math.floor(pb / 2);
  return mod;
}

export function passiveScore(modifier: number, advantage: "none" | "advantage" | "disadvantage" = "none"): number {
  return 10 + modifier + (advantage === "advantage" ? 5 : advantage === "disadvantage" ? -5 : 0);
}

export function spellSaveDc(abilityScore: number, level: number): number {
  return 8 + abilityModifier(abilityScore) + proficiencyBonus(level);
}

export function spellAttackBonus(abilityScore: number, level: number): number {
  return abilityModifier(abilityScore) + proficiencyBonus(level);
}

/** 2024 Zorluk Sınıfları */
export const DC_LADDER = { veryEasy: 5, easy: 10, medium: 15, hard: 20, veryHard: 25, nearlyImpossible: 30 } as const;
export const DC_LABELS: Record<number, string> = {
  5: "Çok Kolay", 10: "Kolay", 15: "Orta", 20: "Zor", 25: "Çok Zor", 30: "Neredeyse İmkânsız",
};

// ─── Taşıma kapasitesi ───

export function carryingCapacity(strScore: number, size: string): number {
  const mult = size === "Tiny" ? 0.5 : size === "Large" ? 2 : size === "Huge" ? 4 : size === "Gargantuan" ? 8 : 1;
  return strScore * 15 * mult;
}
