// Kodeks (Bestiary + Dünya Ansiklopedisi) — keşif düzeyleri ve oyuncu görünümleri. Saf fonksiyonlar.
// Oyuncu ansiklopedinin tamamını başlangıçta görmez: her kayıt karakterin maceralarında öğrendiği kadar açılır.
import { ABILITIES, CONDITIONS, DAMAGE_TYPES, SIZES, SKILL_KEYS } from "@/content/srd/core";
import type { MonsterDef } from "@/content/srd/monsters";
import { CR_XP, xpForCr } from "./encounter";

export const CODEX_LEVELS = ["unknown", "heard", "partial", "discovered"] as const;
export type CodexLevel = (typeof CODEX_LEVELS)[number];
export const CODEX_LEVEL_LABELS: Record<CodexLevel, string> = {
  unknown: "Bilinmiyor",
  heard: "Duyulmuş",
  partial: "Kısmen biliniyor",
  discovered: "Keşfedilmiş",
};

export function isCodexLevel(v: unknown): v is CodexLevel {
  return typeof v === "string" && (CODEX_LEVELS as readonly string[]).includes(v);
}

export function codexRank(l: CodexLevel | null | undefined) {
  return l ? CODEX_LEVELS.indexOf(l) : 0;
}

/** Bilgi geri gitmez: yalnızca daha yüksek düzey kabul edilir. */
export function raiseLevel(current: CodexLevel | null | undefined, next: CodexLevel): CodexLevel {
  return codexRank(next) > codexRank(current) ? next : current ?? "unknown";
}

/** Birden fazla maceradaki bilgiyi birleştirir (en yüksek düzey). */
export function mergeLevels(levels: (string | null | undefined)[]): CodexLevel {
  let best: CodexLevel = "unknown";
  for (const l of levels) if (isCodexLevel(l)) best = raiseLevel(best, l);
  return best;
}

/** Kodeks kaydı başvurusu: "monster:<anahtar>" ya da "entry:<kimlik>". */
export type CodexRef = `monster:${string}` | `entry:${string}`;
export function parseCodexRef(ref: string): { type: "monster" | "entry"; id: string } | null {
  const m = /^(monster|entry):(.+)$/.exec(ref);
  return m ? { type: m[1] as "monster" | "entry", id: m[2] } : null;
}

// ─────────────────────────────── oyuncu görünümleri ───────────────────────────────

export type PlayerMonsterView =
  | { level: "heard"; key: string; name: string; type: string; size: string; description: string; habitat: string }
  | { level: "partial"; key: string; name: string; type: string; size: string; description: string; habitat: string; behavior: string; ac: number; hp: number; speed: Record<string, number>; cr: number; senses: string; languages: string }
  | { level: "discovered"; def: MonsterDef };

/** Canavarın oyuncunun bildiği kadarı. "unknown" → null (istemciye hiç gitmez). */
export function playerMonsterView(def: MonsterDef, level: CodexLevel): PlayerMonsterView | null {
  const base = { key: def.key, name: def.name, type: def.type, size: def.size, description: def.description, habitat: def.habitat };
  switch (level) {
    case "unknown":
      return null;
    case "heard":
      return { level, ...base };
    case "partial":
      return { level, ...base, behavior: def.behavior, ac: def.ac, hp: def.hp, speed: def.speed, cr: def.cr, senses: def.senses, languages: def.languages };
    case "discovered":
      return { level, def };
  }
}

export interface EntryLike {
  id: string;
  category: string;
  title: string;
  summary: string | null;
  content: string | null;
  deepContent: string | null;
  secretContent?: string | null;
  tags?: unknown;
}

export interface PlayerEntryView {
  id: string;
  category: string;
  title: string;
  level: Exclude<CodexLevel, "unknown">;
  summary: string | null;
  content: string | null;
  deepContent: string | null;
}

/** Ansiklopedi kaydının oyuncuya açık kısmı. DM sırrı (secretContent) hiçbir düzeyde dönmez. */
export function playerEntryView(e: EntryLike, level: CodexLevel): PlayerEntryView | null {
  if (level === "unknown") return null;
  return {
    id: e.id,
    category: e.category,
    title: e.title,
    level,
    summary: e.summary,
    content: codexRank(level) >= codexRank("partial") ? e.content : null,
    deepContent: level === "discovered" ? e.deepContent : null,
  };
}

export const ENCYCLOPEDIA_CATEGORIES = {
  region: "Bölgeler",
  city: "Şehirler",
  kingdom: "Krallıklar",
  people: "Halklar",
  species: "Irklar",
  religion: "Dinler",
  organization: "Örgütler",
  person: "Önemli kişiler",
  history: "Tarihsel olaylar",
  myth: "Mitolojik varlıklar",
  legend: "Efsaneler",
  politics: "Siyasi yapılar",
} as const;
export type EncyclopediaCategory = keyof typeof ENCYCLOPEDIA_CATEGORIES;
export const ENCYCLOPEDIA_CATEGORY_KEYS = Object.keys(ENCYCLOPEDIA_CATEGORIES) as [EncyclopediaCategory, ...EncyclopediaCategory[]];

// ─────────────────────────────── homebrew canavar doğrulaması ───────────────────────────────

const DAMAGE_KEYS = new Set(Object.keys(DAMAGE_TYPES));
/** Standart zarlar (d4–d20) ve makul sınırlar — DM araçları ve Stüdyo şemalarıyla aynı kural. */
const STANDARD_DICE = /^\s*\d{1,2}d(4|6|8|10|12|20)(\s*[+-]\s*\d{1,3})?\s*$/;
const CONDITION_KEYS = new Set(Object.keys(CONDITIONS));

/**
 * Kullanıcının tasarladığı canavarı motorun kullanabileceği biçimde doğrular. Savaş motoru saldırıları
 * `attack` verisinden çözer; bu yüzden zar notasyonu, hasar türü ve bonuslar kural sınırları içinde olmalı.
 */
export function validateMonsterDef(def: MonsterDef): string[] {
  const e: string[] = [];
  if (!def.name.trim()) e.push("Ad boş olamaz");
  if (!(def.size in SIZES)) e.push(`Bilinmeyen boyut: ${def.size}`);
  if (def.ac < 1 || def.ac > 30) e.push("Zırh Sınıfı 1-30 olmalı");
  if (def.hp < 1 || def.hp > 1000) e.push("Can Puanı 1-1000 olmalı");
  if (!STANDARD_DICE.test(def.hitDice)) e.push(`Geçersiz Can Zarı: ${def.hitDice}`);
  for (const a of ABILITIES) if (!Number.isInteger(def[a]) || def[a] < 1 || def[a] > 30) e.push(`${a.toUpperCase()} 1-30 olmalı`);
  for (const [k, v] of Object.entries(def.speed)) if (!Number.isInteger(v) || v < 0 || v > 200) e.push(`Hız (${k}) 0-200 ft olmalı`);
  if (!Object.values(def.speed).some((v) => v > 0)) e.push("En az bir hız değeri olmalı");
  for (const [k, v] of Object.entries(def.savingThrows ?? {})) if (!(ABILITIES as readonly string[]).includes(k) || Math.abs(v ?? 0) > 20) e.push(`Geçersiz kurtarma bonusu: ${k}`);
  for (const [k, v] of Object.entries(def.skills ?? {})) if (!(SKILL_KEYS as readonly string[]).includes(k) || Math.abs(v) > 20) e.push(`Geçersiz beceri: ${k}`);
  for (const list of [def.resistances, def.immunities, def.vulnerabilities]) for (const d of list ?? []) if (!DAMAGE_KEYS.has(d)) e.push(`Bilinmeyen hasar türü: ${d}`);
  for (const c of def.conditionImmunities ?? []) if (!CONDITION_KEYS.has(c)) e.push(`Bilinmeyen durum: ${c}`);
  if (CR_XP[String(def.cr)] == null) e.push(`Geçersiz Meydan Okuma: ${def.cr}`);
  else if (def.xp !== xpForCr(def.cr)) e.push(`XP Meydan Okuma ile uyuşmuyor (KD ${def.cr} → ${xpForCr(def.cr)} XP)`);
  if (!def.actions.length) e.push("En az bir eylem olmalı");
  const names = new Set<string>();
  for (const a of def.actions) {
    if (!a.name.trim()) e.push("Eylem adı boş olamaz");
    const lower = a.name.toLocaleLowerCase("tr");
    if (names.has(lower)) e.push(`Yinelenen eylem adı: ${a.name}`);
    names.add(lower);
    if (!a.attack) continue;
    if (!Number.isInteger(a.attack.bonus) || a.attack.bonus < -5 || a.attack.bonus > 20) e.push(`${a.name}: saldırı bonusu -5..+20 olmalı`);
    if (!DAMAGE_KEYS.has(a.attack.damageType)) e.push(`${a.name}: bilinmeyen hasar türü ${a.attack.damageType}`);
    if (!STANDARD_DICE.test(a.attack.damage)) e.push(`${a.name}: geçersiz hasar zarı "${a.attack.damage}" (XdY+Z, d4–d20)`);
  }
  if (!def.actions.some((a) => a.attack)) e.push("Savaşta kullanılabilmesi için en az bir saldırı eylemi (bonus ve hasar zarı) olmalı");
  return e;
}
