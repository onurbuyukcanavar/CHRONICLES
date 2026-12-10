// DM Stüdyosu girdi şemaları. Etki ve koşul biçimleri oyun kitabı motorundaki (engine/gamebook) tiplerle birebir aynıdır;
// sunucu bunları doğrudan derleyiciye ve motora verir.
import { SCENE_SKETCH_KEYS } from "@/content/sketches";
import { z } from "zod";
import { ABILITIES, SKILL_KEYS, type Skill } from "@/content/srd/core";
import { LIGHTINGS, LOCATION_KINDS, MOODS, SOUND_PROFILES, TEMPERATURES, TIMES, VISIBILITIES, WEATHERS } from "@/engine/atmosphere";

const id = z.string().min(1).max(40);
const text = (max: number) => z.string().trim().max(max).nullable().optional();
const dice = z.string().trim().regex(/^\s*\d{1,2}d(4|6|8|10|12|20)(\s*[+-]\s*\d{1,2})?\s*$/, "Zar notasyonu XdY(+Z) olmalı");
const flagName = z.string().trim().min(1).max(60).regex(/^[\p{L}\p{N}_:.-]+$/u, "Bayrak adında boşluk olamaz");

export const JOURNAL_CATEGORIES = ["discovery", "npc", "quest-start", "quest-complete", "decision", "combat", "triumph", "failure", "item", "milestone", "dialogue", "growth"] as const;

export const effectSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("item"), key: z.string().min(1).max(60), qty: z.number().int().min(1).max(50).optional() }),
  z.object({ type: z.literal("gold"), amount: z.number().int().min(-1000).max(1000).refine((v) => v !== 0, "0 olamaz") }),
  z.object({ type: z.literal("xp"), amount: z.number().int().min(1).max(150), reason: z.string().trim().min(1).max(120) }),
  z.object({ type: z.literal("damage"), dice, damageType: z.string().min(1).max(20), reason: z.string().trim().min(1).max(120) }),
  z.object({ type: z.literal("heal"), dice, reason: z.string().trim().min(1).max(120) }),
  z.object({ type: z.literal("condition"), condition: z.string().min(1).max(30), active: z.boolean() }),
  z.object({ type: z.literal("flag"), flag: flagName, value: z.boolean().optional() }),
  z.object({ type: z.literal("journal"), title: z.string().trim().min(1).max(100), category: z.enum(JOURNAL_CATEGORIES), content: z.string().trim().min(1).max(1200) }),
  z.object({ type: z.literal("rest"), kind: z.enum(["short", "long"]) }),
  z.object({ type: z.literal("reveal"), location: id, level: z.enum(["discovered", "known"]) }),
  z.object({ type: z.literal("quest"), quest: id, status: z.enum(["active", "completed", "failed"]) }),
  z.object({ type: z.literal("objective"), quest: id, objective: id }),
  z.object({ type: z.literal("attitude"), npc: id, delta: z.number().int().min(-100).max(100).refine((v) => v !== 0, "0 olamaz") }),
  z.object({ type: z.literal("codex"), ref: z.string().max(80).regex(/^(monster|entry):[\w-]+$/, "Geçersiz kodeks kaydı"), level: z.enum(["heard", "partial", "discovered"]) }),
]);
export const effectsSchema = z.array(effectSchema).max(12);

export const requirementSchema = z
  .object({
    flag: flagName.optional(),
    notFlag: flagName.optional(),
    item: z.string().min(1).max(60).optional(),
    minGold: z.number().int().min(1).max(100000).optional(),
    classes: z.array(z.string().min(1).max(20)).min(1).max(12).optional(),
    quest: z.object({ id, status: z.enum(["unknown", "active", "completed", "failed"]) }).optional(),
  })
  .strict();

export const triggerSchema = z.object({
  id: z.string().trim().min(1).max(40).regex(/^[\p{L}\p{N}_-]+$/u),
  requires: requirementSchema.optional(),
  text: text(2000),
  effects: effectsSchema.optional(),
  goto: id.nullable().optional(),
});

// ─────────────────────────────── kampanya ───────────────────────────────

export const campaignFields = {
  name: z.string().trim().min(1).max(80),
  summary: text(500),
  playerIntro: text(1500),
  mainStory: text(6000),
  mainConflict: text(2000),
  antagonist: text(2000),
  turningPoints: text(4000),
  secrets: text(6000),
  tone: text(40),
  genre: text(60),
  theme: text(200),
  difficulty: z.enum(["story", "normal", "hard"]).optional(),
  recommendedLevel: z.number().int().min(1).max(20).optional(),
  worldId: id.nullable().optional(),
};
export const createCampaignSchema = z.object(campaignFields).strict();
export const patchCampaignSchema = z.object(campaignFields).partial().strict();

// ─────────────────────────────── sahne ───────────────────────────────

export const sceneSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().max(6000),
    locationId: id.nullable().optional(),
    isStart: z.boolean().optional(),
    mood: z.enum(MOODS).nullable().optional(),
    lightLevel: z.enum(LIGHTINGS).nullable().optional(),
    timeOfDay: z.enum(TIMES).nullable().optional(),
    weather: z.enum(WEATHERS).nullable().optional(),
    temperature: z.enum(TEMPERATURES).nullable().optional(),
    visibility: z.enum(VISIBILITIES).nullable().optional(),
    environmentType: z.enum(LOCATION_KINDS).nullable().optional(),
    soundKey: z.enum(Object.keys(SOUND_PROFILES) as [string, ...string[]]).nullable().optional(),
    sketchKey: z.enum(SCENE_SKETCH_KEYS).nullable().optional(),
    isCheckpoint: z.boolean().optional(),
    possibleEvents: text(4000),
    successConditions: text(2000),
    failureConditions: text(2000),
    dmNotes: text(6000),
    hiddenInfo: text(4000),
    onEnter: effectsSchema.nullable().optional(),
    triggers: z.array(triggerSchema).max(10).nullable().optional(),
    endingKind: z.enum(["victory", "defeat", "neutral"]).nullable().optional(),
    endingTitle: text(80),
    nodeX: z.number().finite().optional(),
    nodeY: z.number().finite().optional(),
    npcIds: z.array(id).max(20).optional(),
    objects: z
      .array(
        z.object({
          id: id.optional(),
          name: z.string().trim().min(1).max(80),
          description: text(1000),
          itemKey: z.string().min(1).max(60).nullable().optional(),
          isHidden: z.boolean().optional(),
          isInteractive: z.boolean().optional(),
          discoveryDc: z.number().int().min(5).max(30).nullable().optional(),
          discoverySkill: z.enum(SKILL_KEYS as [Skill, ...Skill[]]).nullable().optional(),
          onInteract: effectsSchema.nullable().optional(),
        }),
      )
      .max(20)
      .optional(),
  })
  .strict();
export const patchSceneSchema = sceneSchema.partial().strict();

const outcomeSchema = z.object({ text: text(2000), effects: effectsSchema.optional(), toSceneId: id.nullable().optional() });

export const choiceSchema = z
  .object({
    id: id.optional(),
    label: z.string().trim().min(1).max(160),
    hint: text(40),
    kind: z.enum(["plain", "check", "combat"]),
    once: z.boolean().optional(),
    requires: requirementSchema.nullable().optional(),
    checkKind: z.enum(["check", "save"]).nullable().optional(),
    skill: z.enum(SKILL_KEYS as [Skill, ...Skill[]]).nullable().optional(),
    ability: z.enum(ABILITIES).nullable().optional(),
    dc: z.number().int().min(5).max(30).nullable().optional(),
    encounterId: id.nullable().optional(),
    outcomes: z.object({
      default: outcomeSchema.optional(),
      success: outcomeSchema.optional(),
      failure: outcomeSchema.optional(),
      victory: outcomeSchema.optional(),
      defeat: outcomeSchema.optional(),
      flee: outcomeSchema.optional(),
    }),
  })
  .strict();
export const MAX_CHOICES = 12;
export const choicesSchema = z.object({ choices: z.array(choiceSchema).max(MAX_CHOICES) }).strict();

/** Grafikte sürükleyerek bağlantı: kaynak sahneye hedefe giden düz bir seçim ekler. */
export const connectSchema = z
  .object({ fromId: z.string().min(1).max(40), toId: z.string().min(1).max(40), label: z.string().trim().min(1).max(120) })
  .strict()
  .refine((v) => v.fromId !== v.toId, { message: "Sahne kendine bağlanamaz", path: ["toId"] });

// ─────────────────────────────── NPC, görev, karşılaşma ───────────────────────────────

export const npcSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    species: text(60), age: text(40), appearance: text(1000), occupation: text(80), personality: text(1000), speechStyle: text(500), dialogue: text(3000),
    motivation: text(1000), goal: text(1000), fear: text(500), secrets: text(2000), backstory: text(3000), knowledge: text(2000),
    inventoryNotes: text(1000), attitudeNotes: text(1000),
    defaultAttitude: z.enum(["hostile", "unfriendly", "neutral", "friendly", "helpful"]).optional(),
    locationId: id.nullable().optional(),
    isAlive: z.boolean().optional(),
  })
  .strict();
export const patchNpcSchema = npcSchema.partial().strict();

export const questSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    summary: text(500),
    description: text(3000),
    kind: z.enum(["main", "side", "personal"]).optional(),
    xpReward: z.number().int().min(0).max(150).optional(),
    giverNpcId: id.nullable().optional(),
    parentQuestId: id.nullable().optional(),
    isHidden: z.boolean().optional(),
    objectives: z.array(z.object({ id: id.optional(), description: z.string().trim().min(1).max(300), isOptional: z.boolean().optional(), isHidden: z.boolean().optional() })).max(12).optional(),
  })
  .strict();
export const patchQuestSchema = questSchema.partial().strict();

export const encounterSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    description: text(2000),
    sceneId: id.nullable().optional(),
    monsters: z.array(z.object({ key: z.string().min(1).max(60), count: z.number().int().min(1).max(6) })).min(1).max(6).optional(),
  })
  .strict();
export const patchEncounterSchema = encounterSchema.partial().strict();
