// Karşılaşma / savaş motoru — saf fonksiyonlar. AI DM araçları bu fonksiyonları çağırır;
// AI hiçbir sayıyı kendisi belirlemez: canavar istatistikleri SRD verisinden, zarlar sunucu RNG'sinden gelir.
import { MONSTERS, type MonsterDef } from "@/content/srd/monsters";
import { abilityModifier } from "./rules";
import { orderInitiative, resolveAttack, type AttackResolution } from "./checks";
import { rollD20, type AdvantageMode, type Rng } from "./dice";
import { modifyDamage } from "./health";

export const MONSTER_BY_KEY: Record<string, MonsterDef> = Object.fromEntries(MONSTERS.map((m) => [m.key, m]));

/** Anahtar → canavar tanımı. Varsayılan SRD; sunucu homebrew canavarları ekleyerek genişletir. */
export type MonsterLookup = Record<string, MonsterDef>;

/** SRD 5.2 Meydan Okuma → XP tablosu. */
export const CR_XP: Record<string, number> = {
  "0": 10, "0.125": 25, "0.25": 50, "0.5": 100, "1": 200, "2": 450, "3": 700, "4": 1100, "5": 1800, "6": 2300, "7": 2900,
  "8": 3900, "9": 5000, "10": 5900, "11": 7200, "12": 8400, "13": 10000, "14": 11500, "15": 13000, "16": 15000, "17": 18000,
  "18": 20000, "19": 22000, "20": 25000, "21": 33000, "22": 41000, "23": 50000, "24": 62000, "25": 75000, "26": 90000,
  "27": 105000, "28": 120000, "29": 135000, "30": 155000,
};
export const CR_VALUES = Object.keys(CR_XP).map(Number);

export function xpForCr(cr: number): number | null {
  return CR_XP[String(cr)] ?? null;
}

export function formatCr(n: number) {
  return n === 0.125 ? "1/8" : n === 0.25 ? "1/4" : n === 0.5 ? "1/2" : String(n);
}

export interface CombatantState {
  id: string;
  kind: "character" | "monster";
  refId: string;
  name: string;
  side: "party" | "enemy";
  initiative: number;
  initiativeOrder: number;
  hp: number;
  maxHp: number;
  ac: number;
  conditions: string[];
  isDefeated: boolean;
}

export class EncounterError extends Error {}

export const MAX_MONSTERS_PER_ENCOUNTER = 12;

/** Canavar listesini doğrular ve numaralı isimlerle (Kurt 1, Kurt 2) örnekler. SRD dışı anahtar reddedilir. */
export function instantiateMonsters(spec: { key: string; count: number }[], lookup: MonsterLookup = MONSTER_BY_KEY): { key: string; name: string; def: MonsterDef }[] {
  const total = spec.reduce((s, m) => s + m.count, 0);
  if (total < 1) throw new EncounterError("Karşılaşmada en az bir canavar olmalı");
  if (total > MAX_MONSTERS_PER_ENCOUNTER) throw new EncounterError(`Bir karşılaşmada en fazla ${MAX_MONSTERS_PER_ENCOUNTER} canavar olabilir`);
  const out: { key: string; name: string; def: MonsterDef }[] = [];
  for (const m of spec) {
    const def = lookup[m.key];
    if (!def) throw new EncounterError(`Bilinmeyen canavar: ${m.key}. Kullanılabilir: ${Object.keys(lookup).join(", ")}`);
    if (!Number.isInteger(m.count) || m.count < 1) throw new EncounterError("Canavar sayısı pozitif tam sayı olmalı");
    for (let i = 1; i <= m.count; i++) out.push({ key: def.key, name: m.count > 1 ? `${def.name} ${i}` : def.name, def });
  }
  return out;
}

/** İnisiyatif atar ve sıralar. Oyuncu da dahil herkes sunucu RNG'siyle atar. */
export function rollInitiativeOrder<T extends { id: string; dexMod: number; mode?: AdvantageMode }>(
  list: T[],
  rng: Rng,
): (T & { initiative: number; natural: number; initiativeOrder: number })[] {
  const rolled = list.map((c) => {
    const r = rollD20(c.dexMod, c.mode ?? "none", rng);
    return { ...c, initiative: r.total, natural: r.natural, modifier: c.dexMod };
  });
  return orderInitiative(rolled).map((c, i) => ({ ...c, initiativeOrder: i }));
}

export function monsterDexMod(def: MonsterDef) {
  return abilityModifier(def.dex);
}

/** Sıradaki ayakta kalan savaşçıya geçer; tur sonunda round artar. */
export function advanceTurn(combatants: Pick<CombatantState, "id" | "initiativeOrder" | "isDefeated">[], turnIndex: number, round: number) {
  const order = [...combatants].sort((a, b) => a.initiativeOrder - b.initiativeOrder);
  if (!order.some((c) => !c.isDefeated)) throw new EncounterError("Ayakta savaşçı kalmadı");
  let idx = turnIndex;
  let r = round;
  for (let step = 0; step < order.length; step++) {
    idx += 1;
    if (idx >= order.length) {
      idx = 0;
      r += 1;
    }
    if (!order[idx].isDefeated) return { turnIndex: idx, round: r, activeId: order[idx].id };
  }
  throw new EncounterError("Sıra ilerletilemedi");
}

export function activeCombatant<T extends { initiativeOrder: number }>(combatants: T[], turnIndex: number): T | undefined {
  return [...combatants].sort((a, b) => a.initiativeOrder - b.initiativeOrder)[turnIndex];
}

/** Canavarın SRD eylemiyle saldırısı. Eylem adı canavarın stat bloğunda yoksa reddedilir. */
export function resolveMonsterAttack(
  def: MonsterDef,
  actionName: string,
  target: { ac: number; resistances?: string[]; immunities?: string[]; vulnerabilities?: string[] },
  mode: AdvantageMode,
  rng: Rng,
): { action: string; damageType: string; attack: AttackResolution; damage: number; modifiedBy: string | null } {
  const action = def.actions.find((a) => a.attack && a.name.toLocaleLowerCase("tr") === actionName.toLocaleLowerCase("tr"));
  if (!action?.attack) {
    const names = def.actions.filter((a) => a.attack).map((a) => a.name);
    throw new EncounterError(`${def.name} için saldırı eylemi bulunamadı: "${actionName}". Geçerli: ${names.join(", ")}`);
  }
  const attack = resolveAttack({ attackBonus: action.attack.bonus, targetAc: target.ac, damage: action.attack.damage, mode }, rng);
  if (!attack.hit) return { action: action.name, damageType: action.attack.damageType, attack, damage: 0, modifiedBy: null };
  const mod = modifyDamage(attack.damage, action.attack.damageType, target);
  return { action: action.name, damageType: action.attack.damageType, attack, damage: mod.amount, modifiedBy: mod.modifiedBy };
}

/** Canavara hasar: direnç/bağışıklık/zafiyet SRD verisinden. 0 CP = yenildi. */
export function damageMonster(def: MonsterDef, hp: number, amount: number, damageType?: string) {
  const mod = damageType
    ? modifyDamage(amount, damageType, { resistances: def.resistances, immunities: def.immunities, vulnerabilities: def.vulnerabilities })
    : { amount, modifiedBy: null };
  const next = Math.max(0, hp - mod.amount);
  return { hp: next, applied: hp - next, modifiedBy: mod.modifiedBy, defeated: next === 0 };
}

export function monsterSaveModifier(def: MonsterDef, ability: "str" | "dex" | "con" | "int" | "wis" | "cha") {
  return def.savingThrows?.[ability] ?? abilityModifier(def[ability]);
}

/** Oyuncuya gösterilen sağlık kademesi — gizli CP değeri istemciye gitmez. */
export function healthBucket(hp: number, maxHp: number): "unhurt" | "wounded" | "bloodied" | "critical" | "down" {
  if (hp <= 0) return "down";
  if (hp >= maxHp) return "unhurt";
  const r = hp / maxHp;
  if (r > 0.5) return "wounded";
  if (r > 0.25) return "bloodied";
  return "critical";
}

export const HEALTH_BUCKET_LABELS: Record<ReturnType<typeof healthBucket>, string> = {
  unhurt: "Sağlam",
  wounded: "Yaralı",
  bloodied: "Kanlar içinde",
  critical: "Ölümün eşiğinde",
  down: "Yere serildi",
};

/** Zafer XP'si: yenilen canavarların SRD XP toplamı (solo oyunda tek karaktere). */
export function encounterXp(defeated: { refId: string }[], lookup: MonsterLookup = MONSTER_BY_KEY) {
  return defeated.reduce((s, c) => s + (lookup[c.refId]?.xp ?? 0), 0);
}

// ─────────────────────────────── karşılaşma zorluğu ───────────────────────────────

/** SRD 5.2 "XP Budget per Character" tablosu: seviye → [Düşük, Orta, Yüksek]. */
export const XP_BUDGET_PER_CHARACTER: Record<number, [number, number, number]> = {
  1: [50, 75, 100], 2: [100, 150, 200], 3: [150, 225, 400], 4: [250, 375, 500], 5: [500, 750, 1100],
  6: [600, 1000, 1400], 7: [750, 1300, 1700], 8: [1000, 1700, 2100], 9: [1300, 2000, 2600], 10: [1600, 2300, 3100],
  11: [1900, 2900, 4100], 12: [2200, 3700, 4700], 13: [2600, 4200, 5400], 14: [2900, 4900, 6200], 15: [3300, 5400, 7800],
  16: [3800, 6100, 9800], 17: [4500, 7200, 11700], 18: [5000, 8700, 14200], 19: [5500, 10700, 17200], 20: [6400, 13200, 22000],
};

export type EncounterDifficulty = "trivial" | "low" | "moderate" | "high" | "deadly";
export const ENCOUNTER_DIFFICULTY_LABELS: Record<EncounterDifficulty, string> = {
  trivial: "Önemsiz", low: "Düşük", moderate: "Orta", high: "Yüksek", deadly: "Ölümcül",
};

/**
 * Karşılaşmanın toplam canavar XP'sini grup bütçesiyle karşılaştırır.
 * Yüksek bütçenin üstü "Ölümcül", düşük bütçenin yarısının altı "Önemsiz" olarak işaretlenir (uyarı amaçlı).
 */
export function encounterDifficulty(monsters: { key: string; count: number }[], partyLevel: number, partySize = 1, lookup: MonsterLookup = MONSTER_BY_KEY) {
  const xp = monsters.reduce((s, m) => s + (lookup[m.key]?.xp ?? 0) * m.count, 0);
  const lv = Math.min(20, Math.max(1, Math.round(partyLevel)));
  const [low, moderate, high] = XP_BUDGET_PER_CHARACTER[lv].map((v) => v * Math.max(1, partySize));
  const rating: EncounterDifficulty = xp > high ? "deadly" : xp > moderate ? "high" : xp > low ? "moderate" : xp >= low / 2 ? "low" : "trivial";
  return { xp, budget: { low, moderate, high }, rating };
}
