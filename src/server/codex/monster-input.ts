// Homebrew canavar girdisi (saf; sunucu servisleri, atölye ve testler kullanır).
import { z } from "zod";
import { ABILITIES, CONDITIONS, DAMAGE_TYPES, SIZES, SKILL_KEYS, type Skill } from "@/content/srd/core";
import type { MonsterDef } from "@/content/srd/monsters";
import { CR_XP, xpForCr } from "@/engine/encounter";

const text = (max: number) => z.string().trim().max(max);
const named = z.object({ name: text(60).min(1), description: text(1000).min(1) });
const damageType = z.enum(Object.keys(DAMAGE_TYPES) as [string, ...string[]]);
const abilityScore = z.number().int().min(1).max(30);

export const monsterInputSchema = z
  .object({
    name: text(80).min(1),
    nameEn: text(80).optional(),
    type: text(60).min(1),
    size: z.enum(Object.keys(SIZES) as [string, ...string[]]),
    alignment: text(60).default("Tarafsız"),
    ac: z.number().int().min(1).max(30),
    hp: z.number().int().min(1).max(1000),
    hitDice: text(20).min(3),
    speed: z.partialRecord(z.enum(["walk", "fly", "swim", "climb", "burrow"]), z.number().int().min(0).max(200)),
    str: abilityScore, dex: abilityScore, con: abilityScore, int: abilityScore, wis: abilityScore, cha: abilityScore,
    savingThrows: z.partialRecord(z.enum(ABILITIES), z.number().int().min(-5).max(20)).optional(),
    skills: z.partialRecord(z.enum(SKILL_KEYS as [Skill, ...Skill[]]), z.number().int().min(-5).max(20)).optional(),
    resistances: z.array(damageType).max(13).optional(),
    immunities: z.array(damageType).max(13).optional(),
    vulnerabilities: z.array(damageType).max(13).optional(),
    conditionImmunities: z.array(z.enum(Object.keys(CONDITIONS) as [string, ...string[]])).max(15).optional(),
    senses: text(200).default(""),
    languages: text(200).default("—"),
    cr: z.number().refine((v) => CR_XP[String(v)] != null, "Geçersiz Meydan Okuma"),
    traits: z.array(named).max(10).optional(),
    actions: z
      .array(
        named.extend({
          attack: z
            .object({ bonus: z.number().int().min(-5).max(20), damage: text(20).min(3), damageType, reach: text(20).optional(), range: text(20).optional() })
            .optional(),
        }),
      )
      .min(1)
      .max(10),
    bonusActions: z.array(named).max(6).optional(),
    reactions: z.array(named).max(6).optional(),
    legendaryActions: z.array(named).max(6).optional(),
    description: text(2000).default(""),
    habitat: text(200).default(""),
    behavior: text(1000).default(""),
    lore: text(4000).optional(),
  })
  .strict();
export type MonsterInput = z.infer<typeof monsterInputSchema>;

/** Girdi → tanım (doğrulama için). */
export function inputToDef(key: string, input: MonsterInput): MonsterDef {
  return { ...input, key, nameEn: input.nameEn || input.name, xp: xpForCr(input.cr) ?? 0, homebrew: true } as MonsterDef;
}
