// HP, ölüm kurtarmaları, dinlenme — saf durum geçişleri.
import { rollD20, rollNotation, type Rng } from "./dice";

export interface HealthState {
  currentHp: number;
  maxHp: number;
  tempHp: number;
  deathSaveSuccesses: number;
  deathSaveFailures: number;
  isDead: boolean;
  isStable: boolean;
}

export interface DamageResult {
  state: HealthState;
  applied: number;
  absorbedByTemp: number;
  modifiedBy: "resistance" | "immunity" | "vulnerability" | null;
  events: string[];
}

export function modifyDamage(amount: number, type: string, defenses: { resistances?: string[]; immunities?: string[]; vulnerabilities?: string[] }) {
  if (defenses.immunities?.includes(type)) return { amount: 0, modifiedBy: "immunity" as const };
  let a = amount;
  let modifiedBy: DamageResult["modifiedBy"] = null;
  if (defenses.resistances?.includes(type)) {
    a = Math.floor(a / 2);
    modifiedBy = "resistance";
  }
  if (defenses.vulnerabilities?.includes(type)) {
    a = a * 2;
    modifiedBy = "vulnerability";
  }
  return { amount: a, modifiedBy };
}

/**
 * Hasar uygular: önce geçici CP, sonra CP. 0'a düşerse bilinçsiz olur;
 * kalan hasar maksimum CP'ye eşit/büyükse anında ölüm. 0 CP'deyken hasar = 1 ölüm başarısızlığı (kritikte 2).
 */
export function applyDamage(
  s: HealthState,
  rawAmount: number,
  opts: { type?: string; critical?: boolean; resistances?: string[]; immunities?: string[]; vulnerabilities?: string[] } = {},
): DamageResult {
  if (!Number.isInteger(rawAmount) || rawAmount < 0) throw new RangeError("Hasar negatif olmayan bir tam sayı olmalı");
  const events: string[] = [];
  const { amount, modifiedBy } = opts.type ? modifyDamage(rawAmount, opts.type, opts) : { amount: rawAmount, modifiedBy: null };
  if (s.isDead) return { state: s, applied: 0, absorbedByTemp: 0, modifiedBy, events: ["Hedef zaten ölü"] };

  const absorbed = Math.min(s.tempHp, amount);
  let remaining = amount - absorbed;
  const next: HealthState = { ...s, tempHp: s.tempHp - absorbed };

  if (s.currentHp === 0) {
    if (remaining >= s.maxHp) {
      next.isDead = true;
      events.push("Ağır hasar: anında ölüm");
    } else if (remaining > 0) {
      next.deathSaveFailures = Math.min(3, s.deathSaveFailures + (opts.critical ? 2 : 1));
      next.isStable = false;
      events.push(opts.critical ? "0 CP'deyken kritik hasar: 2 ölüm başarısızlığı" : "0 CP'deyken hasar: 1 ölüm başarısızlığı");
      if (next.deathSaveFailures >= 3) {
        next.isDead = true;
        events.push("Üç ölüm başarısızlığı: karakter öldü");
      }
    }
    return { state: next, applied: remaining, absorbedByTemp: absorbed, modifiedBy, events };
  }

  const hpAfter = s.currentHp - remaining;
  if (hpAfter <= 0) {
    const overflow = -hpAfter;
    next.currentHp = 0;
    if (overflow >= s.maxHp) {
      next.isDead = true;
      events.push("Ağır hasar: anında ölüm");
    } else {
      next.deathSaveSuccesses = 0;
      next.deathSaveFailures = 0;
      next.isStable = false;
      events.push("0 CP: bilinçsiz, ölüm kurtarmaları başlar");
    }
    remaining = s.currentHp;
  } else next.currentHp = hpAfter;
  return { state: next, applied: remaining, absorbedByTemp: absorbed, modifiedBy, events };
}

export function heal(s: HealthState, amount: number): HealthState {
  if (!Number.isInteger(amount) || amount < 0) throw new RangeError("İyileştirme negatif olmayan tam sayı olmalı");
  if (s.isDead) return s;
  const hp = Math.min(s.maxHp, s.currentHp + amount);
  const wasDown = s.currentHp === 0 && amount > 0;
  return {
    ...s,
    currentHp: hp,
    deathSaveSuccesses: wasDown ? 0 : s.deathSaveSuccesses,
    deathSaveFailures: wasDown ? 0 : s.deathSaveFailures,
    isStable: wasDown ? false : s.isStable,
  };
}

/** Geçici CP birikmez: yüksek olan kalır. */
export function grantTempHp(s: HealthState, amount: number): HealthState {
  return { ...s, tempHp: Math.max(s.tempHp, amount) };
}

export interface DeathSaveResult {
  state: HealthState;
  roll: number;
  outcome: "success" | "failure" | "double-failure" | "revived" | "stable" | "dead";
}

/** Ölüm kurtarması: 10+ başarı, 20 = 1 CP ile uyanır, 1 = iki başarısızlık. */
export function rollDeathSave(s: HealthState, rng: Rng): DeathSaveResult {
  if (s.currentHp > 0 || s.isDead || s.isStable) throw new Error("Ölüm kurtarması yalnızca 0 CP'de ve dengesizken atılır");
  const r = rollD20(0, "none", rng).natural;
  if (r === 20) return { roll: r, outcome: "revived", state: { ...s, currentHp: 1, deathSaveSuccesses: 0, deathSaveFailures: 0 } };
  if (r === 1) {
    const f = Math.min(3, s.deathSaveFailures + 2);
    return { roll: r, outcome: f >= 3 ? "dead" : "double-failure", state: { ...s, deathSaveFailures: f, isDead: f >= 3 } };
  }
  if (r >= 10) {
    const succ = s.deathSaveSuccesses + 1;
    if (succ >= 3) return { roll: r, outcome: "stable", state: { ...s, deathSaveSuccesses: 0, deathSaveFailures: 0, isStable: true } };
    return { roll: r, outcome: "success", state: { ...s, deathSaveSuccesses: succ } };
  }
  const f = s.deathSaveFailures + 1;
  return { roll: r, outcome: f >= 3 ? "dead" : "failure", state: { ...s, deathSaveFailures: f, isDead: f >= 3 } };
}

/** Kısa dinlenme: Hit Die harcayarak iyileşme. */
export function spendHitDice(
  s: HealthState,
  opts: { count: number; hitDie: number; conMod: number; available: number },
  rng: Rng,
): { state: HealthState; rolls: number[]; healed: number; spent: number } {
  const count = Math.min(opts.count, opts.available);
  if (count < 1) throw new Error("Harcanacak Hit Die yok");
  const rolls: number[] = [];
  let total = 0;
  for (let i = 0; i < count; i++) {
    const r = rollNotation(`1d${opts.hitDie}`, rng).total;
    rolls.push(r);
    total += Math.max(0, r + opts.conMod);
  }
  const state = heal(s, total);
  return { state, rolls, healed: state.currentHp - s.currentHp, spent: count };
}

/** Uzun dinlenme: CP tam, harcanan Hit Die'ların tamamı geri gelir (2024), bitkinlik -1. */
export function longRest(s: HealthState, level: number, hitDiceSpent: number, exhaustion: number) {
  return {
    state: { ...s, currentHp: s.isDead ? 0 : s.maxHp, tempHp: 0, deathSaveFailures: 0, deathSaveSuccesses: 0, isStable: false },
    hitDiceSpent: 0,
    exhaustion: Math.max(0, exhaustion - 1),
    hitDiceRecovered: Math.min(hitDiceSpent, level),
  };
}
