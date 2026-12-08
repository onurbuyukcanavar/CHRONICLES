// Yetenek kontrolü, kurtarma atışı ve saldırı çözümleri — AI'nın önerdiği mekanik komutlar burada yürütülür.
import { criticalDamageNotation, rollD20, rollNotation, type AdvantageMode, type Rng } from "./dice";

export interface CheckResolution {
  kind: "check" | "save";
  rolls: number[];
  natural: number;
  modifier: number;
  total: number;
  dc: number;
  success: boolean;
  margin: number;
  mode: AdvantageMode;
}

/** 2024: yetenek kontrollerinde ve kurtarmalarda doğal 20/1 otomatik başarı/başarısızlık değildir. */
export function resolveCheck(opts: { modifier: number; dc: number; mode?: AdvantageMode; kind?: "check" | "save"; autoFail?: boolean }, rng: Rng): CheckResolution {
  if (!Number.isInteger(opts.dc) || opts.dc < 1 || opts.dc > 40) throw new RangeError("Geçersiz Zorluk Sınıfı");
  const r = rollD20(opts.modifier, opts.mode ?? "none", rng);
  const success = opts.autoFail ? false : r.total >= opts.dc;
  return { kind: opts.kind ?? "check", rolls: r.rolls, natural: r.natural, modifier: opts.modifier, total: r.total, dc: opts.dc, success, margin: r.total - opts.dc, mode: r.mode };
}

export interface AttackResolution {
  rolls: number[];
  natural: number;
  attackTotal: number;
  targetAc: number;
  hit: boolean;
  critical: boolean;
  damageNotation?: string;
  damageRolls?: number[];
  damage: number;
  mode: AdvantageMode;
}

/** Saldırı: doğal 20 her zaman isabet + kritik; doğal 1 her zaman ıskalama. */
export function resolveAttack(
  opts: { attackBonus: number; targetAc: number; damage: string; mode?: AdvantageMode; critRange?: number; autoCritOnHit?: boolean },
  rng: Rng,
): AttackResolution {
  const r = rollD20(opts.attackBonus, opts.mode ?? "none", rng, opts.critRange ?? 20);
  const critical = r.isCritical || false;
  const hit = !r.isFumble && (critical || r.total >= opts.targetAc);
  const isCrit = hit && (critical || !!opts.autoCritOnHit);
  if (!hit) return { rolls: r.rolls, natural: r.natural, attackTotal: r.total, targetAc: opts.targetAc, hit, critical: false, damage: 0, mode: r.mode };
  const notation = isCrit ? criticalDamageNotation(opts.damage) : opts.damage;
  const dmg = rollNotation(notation, rng);
  return {
    rolls: r.rolls,
    natural: r.natural,
    attackTotal: r.total,
    targetAc: opts.targetAc,
    hit,
    critical: isCrit,
    damageNotation: notation,
    damageRolls: dmg.terms.flatMap((t) => t.kept),
    damage: Math.max(0, dmg.total),
    mode: r.mode,
  };
}

/** Kurtarma gerektiren etki: başarısızlıkta tam, başarıda yarım (veya sıfır) hasar. */
export function resolveSaveForDamage(
  opts: { saveModifier: number; dc: number; damage: string; halfOnSave: boolean; mode?: AdvantageMode },
  rng: Rng,
) {
  const save = resolveCheck({ modifier: opts.saveModifier, dc: opts.dc, mode: opts.mode, kind: "save" }, rng);
  const dmg = rollNotation(opts.damage, rng);
  const damage = save.success ? (opts.halfOnSave ? Math.floor(dmg.total / 2) : 0) : dmg.total;
  return { save, damageRolls: dmg.terms.flatMap((t) => t.kept), fullDamage: dmg.total, damage };
}

/** İnisiyatif sıralaması: toplam büyükten küçüğe, eşitlikte yüksek değiştirici, sonra sabit kimlik sırası. */
export function orderInitiative<T extends { id: string; initiative: number; modifier: number }>(list: T[]): T[] {
  return [...list].sort((a, b) => b.initiative - a.initiative || b.modifier - a.modifier || a.id.localeCompare(b.id));
}
