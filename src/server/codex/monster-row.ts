// Veritabanı canavar satırı → motorun canavar tanımı (saf; derleyici ve testler de kullanır).
import type { Monster, Prisma } from "@prisma/client";
import type { MonsterDef } from "@/content/srd/monsters";

const arr = <T>(v: Prisma.JsonValue | null | undefined) => (Array.isArray(v) ? (v as unknown as T[]) : undefined);
const rec = <T>(v: Prisma.JsonValue | null | undefined) => (v && typeof v === "object" && !Array.isArray(v) ? (v as unknown as T) : undefined);

/** Veritabanı satırını motorun canavar tanımına çevirir. */
export function rowToDef(m: Monster): MonsterDef {
  return {
    key: m.key ?? m.id,
    name: m.name,
    nameEn: m.nameEn ?? m.name,
    type: m.type,
    size: m.size,
    alignment: m.alignment ?? "",
    ac: m.ac,
    hp: m.hp,
    hitDice: m.hitDice,
    speed: rec<Record<string, number>>(m.speed) ?? { walk: 30 },
    str: m.str, dex: m.dex, con: m.con, int: m.int, wis: m.wis, cha: m.cha,
    savingThrows: rec(m.savingThrows),
    skills: rec(m.skills),
    resistances: arr(m.resistances),
    immunities: arr(m.immunities),
    vulnerabilities: arr(m.vulnerabilities),
    conditionImmunities: arr(m.conditionImmunities),
    senses: m.senses ?? "",
    languages: m.languages ?? "—",
    cr: m.cr,
    xp: m.xp,
    traits: arr(m.traits),
    actions: arr(m.actions) ?? [],
    bonusActions: arr(m.bonusActions),
    reactions: arr(m.reactions),
    legendaryActions: arr(m.legendaryActions),
    description: m.description ?? "",
    habitat: m.habitat ?? "",
    behavior: m.behavior ?? "",
    lore: m.lore ?? undefined,
    homebrew: !!m.ownerId,
  };
}

