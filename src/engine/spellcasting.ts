// SPELL ENGINE — büyü yuvası tabloları ve büyü hesaplamaları (2024).
import type { CasterType } from "@/content/srd/classes";

/** Tam büyücü yuvaları: [seviye-1][yuva seviyesi-1] */
export const FULL_CASTER_SLOTS: number[][] = [
  [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

export interface SlotRow {
  slotLevel: number;
  max: number;
  isPact: boolean;
}

export function spellSlotsFor(casterType: CasterType, classLevel: number): SlotRow[] {
  if (classLevel < 1) return [];
  switch (casterType) {
    case "none":
      return [];
    case "full":
      return FULL_CASTER_SLOTS[classLevel - 1].map((max, i) => ({ slotLevel: i + 1, max, isPact: false }));
    case "half": {
      // 2024: Paladin ve Korucu 1. seviyede büyü kullanır; yuvalar tam büyücü tablosunun yukarı yuvarlanmış yarısıdır.
      const eff = Math.ceil(classLevel / 2);
      return FULL_CASTER_SLOTS[eff - 1].map((max, i) => ({ slotLevel: i + 1, max, isPact: false }));
    }
    case "pact": {
      const count = classLevel === 1 ? 1 : classLevel <= 10 ? 2 : classLevel <= 16 ? 3 : 4;
      const level = Math.min(5, Math.ceil(classLevel / 2));
      return [{ slotLevel: level, max: count, isPact: true }];
    }
  }
}

/** Karakterin yapabileceği en yüksek büyü seviyesi */
export function maxSpellLevel(casterType: CasterType, classLevel: number): number {
  const slots = spellSlotsFor(casterType, classLevel);
  return slots.length ? Math.max(...slots.map((s) => s.slotLevel)) : 0;
}

/** Cantrip zar sayısı: 1 / 2 (5. sv) / 3 (11. sv) / 4 (17. sv) */
export function cantripDiceMultiplier(characterLevel: number): number {
  return characterLevel >= 17 ? 4 : characterLevel >= 11 ? 3 : characterLevel >= 5 ? 2 : 1;
}

/** Hasar/iyileştirme notasyonunu karakter seviyesine veya yuva seviyesine göre ölçekler. */
export function scaleSpellDice(
  base: string,
  scaling: { kind: "cantrip" } | { kind: "slot"; dicePerLevel: string } | undefined,
  opts: { characterLevel: number; spellLevel: number; slotLevel?: number },
): string {
  if (!scaling) return base;
  if (scaling.kind === "cantrip") {
    const mult = cantripDiceMultiplier(opts.characterLevel);
    return base.replace(/^(\d+)d(\d+)/, (_, n, d) => `${parseInt(n, 10) * mult}d${d}`);
  }
  const extra = Math.max(0, (opts.slotLevel ?? opts.spellLevel) - opts.spellLevel);
  if (extra === 0) return base;
  const m = scaling.dicePerLevel.match(/^(\d+)d(\d+)$/);
  if (!m) return base;
  const addN = parseInt(m[1], 10) * extra;
  const baseMatch = base.match(/^(\d+)d(\d+)(.*)$/);
  if (baseMatch && baseMatch[2] === m[2]) return `${parseInt(baseMatch[1], 10) + addN}d${baseMatch[2]}${baseMatch[3]}`;
  return `${base}+${addN}d${m[2]}`;
}

export class SpellSlotError extends Error {}

/** Bir yuva harcar; uygun yuva yoksa hata fırlatır. Yeni yuva durumunu döndürür (saf). */
export function expendSlot<T extends { slotLevel: number; max: number; used: number; isPact: boolean }>(
  slots: T[],
  slotLevel: number,
): T[] {
  const idx = slots.findIndex((s) => s.slotLevel === slotLevel && s.used < s.max);
  if (idx === -1) throw new SpellSlotError(`${slotLevel}. seviye kullanılabilir büyü yuvası yok`);
  return slots.map((s, i) => (i === idx ? { ...s, used: s.used + 1 } : s));
}

export function restoreSlots<T extends { used: number; isPact: boolean }>(slots: T[], rest: "short" | "long"): T[] {
  return slots.map((s) => (rest === "long" || s.isPact ? { ...s, used: 0 } : s));
}
