import { z } from "zod";
import { ABILITIES, SKILL_KEYS } from "@/content/srd/core";

const text = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));
const skill = z.enum(SKILL_KEYS as [string, ...string[]]);
const score = z.number().int().min(3).max(20);

export const abilityScoresSchema = z.object(Object.fromEntries(ABILITIES.map((a) => [a, score])) as Record<(typeof ABILITIES)[number], typeof score>);

export const characterCreateSchema = z.object({
  name: z.string().trim().min(1, "Ad gerekli").max(60),
  pronouns: text(40), age: text(40), height: text(40), appearance: text(1000), hair: text(80), eyes: text(80), skin: text(80),
  distinguishingMarks: text(500), description: text(2000), alignment: text(4),
  speciesKey: z.string().max(40),
  speciesOption: z.string().max(40).optional(),
  size: z.string().max(20).optional(),
  speciesSkills: z.array(skill).max(3).optional(),
  versatileFeat: z.string().max(40).optional(),
  skilledSkills: z.array(skill).max(3).optional(),
  classKey: z.string().max(40),
  classSkills: z.array(skill).max(5),
  fightingStyle: z.string().max(40).optional(),
  expertise: z.array(skill).max(4).optional(),
  backgroundKey: z.string().max(40),
  backgroundBonus: z.partialRecord(z.enum(ABILITIES), z.number().int().min(0).max(2)),
  abilityMethod: z.enum(["standard", "pointbuy", "roll"]),
  baseScores: abilityScoresSchema,
  rolledPool: z.array(z.number().int().min(3).max(18)).length(6).optional(),
  rolledSignature: z.string().max(200).optional(),
  languages: z.array(z.string().max(30)).max(4),
  classEquipment: z.enum(["package", "gold"]),
  backgroundEquipment: z.enum(["package", "gold"]),
  cantrips: z.array(z.string().max(40)).max(6),
  spells: z.array(z.string().max(40)).max(8),
  initiateCantrips: z.array(z.string().max(40)).max(2).optional(),
  initiateSpell: z.string().max(40).optional(),
  personalityTraits: text(2000), ideals: text(2000), bonds: text(2000), flaws: text(2000), motivations: text(2000),
  fears: text(2000), family: text(2000), relationships: text(2000), goals: text(2000), backstory: text(10000),
});

export type CharacterCreatePayload = z.infer<typeof characterCreateSchema>;
