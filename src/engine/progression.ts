// Seviye ilerlemesi — yeni seviyede kazanılanları hesaplar (saf).
import { CLASSES } from "@/content/srd/classes";
import { SPECIES } from "@/content/srd/species";
import type { Ability, Skill } from "@/content/srd/core";
import { choicesForLevel, validateChoices, type PendingChoices } from "./choices";
import { abilityModifier, averageHitDie, levelForXp, MAX_ABILITY_SCORE, type AbilityScores } from "./rules";
import { spellSlotsFor } from "./spellcasting";
import { resolveUses, type FeatureRecord } from "./character";

export interface LevelUpInput {
  classKey: string;
  currentLevel: number;
  xp: number;
  speciesKey: string;
  scores: AbilityScores;
  subclassKey?: string | null;
  /** Yetenek Puanı Artışı seçimi (+2 tek, veya +1/+1) */
  asi?: Partial<Record<Ability, number>>;
  /** Mevcut beceri yeterlilikleri/uzmanlıkları ve diller (seçim doğrulaması için) */
  proficientSkills?: Skill[];
  expertSkills?: Skill[];
  knownLanguages?: string[];
  /** Özellik seçimleri: Uzmanlık becerileri ve ek diller */
  expertise?: Skill[];
  languages?: string[];
}

export interface LevelUpPlan {
  newLevel: number;
  hpGain: number;
  newFeatures: FeatureRecord[];
  spellSlots: { slotLevel: number; max: number; isPact: boolean }[];
  needsSubclass: boolean;
  needsAsi: boolean;
  asiApplied: Partial<Record<Ability, number>>;
  /** Bu seviyede gereken seçimler (arayüz bunları sorar) */
  choices: PendingChoices;
  errors: string[];
}

export function planLevelUp(input: LevelUpInput): LevelUpPlan {
  const errors: string[] = [];
  const cls = CLASSES[input.classKey];
  const species = SPECIES[input.speciesKey];
  if (!cls) throw new Error("Geçersiz sınıf");
  const newLevel = input.currentLevel + 1;
  if (newLevel > 20) errors.push("Azami seviyeye ulaşıldı");
  if (levelForXp(input.xp) < newLevel) errors.push("Seviye atlamak için yeterli XP yok");

  const needsSubclass = newLevel === 3 && !input.subclassKey;
  const subclass = cls.subclasses.find((sc) => sc.key === input.subclassKey);
  if (newLevel >= 3 && input.subclassKey && !subclass) errors.push("Geçersiz alt sınıf");
  if (needsSubclass) errors.push("3. seviyede alt sınıf seçilmeli");

  const asiFeature = cls.features.find((f) => f.level === newLevel && f.key.startsWith("asi-"));
  const needsAsi = !!asiFeature;
  const asiApplied: Partial<Record<Ability, number>> = {};
  if (needsAsi) {
    const entries = Object.entries(input.asi ?? {}).filter(([, v]) => v) as [Ability, number][];
    const total = entries.reduce((s, [, v]) => s + v, 0);
    const shapeOk = total === 2 && entries.every(([, v]) => v === 1 || v === 2) && entries.length <= 2;
    if (!shapeOk) errors.push("Yetenek Puanı Artışı: bir yeteneğe +2 veya iki yeteneğe +1 dağıt");
    for (const [a, v] of entries) {
      if (input.scores[a] + v > MAX_ABILITY_SCORE) errors.push(`${a} 20'yi aşamaz`);
      asiApplied[a] = v;
    }
  }

  const choices = choicesForLevel(cls, newLevel, input.proficientSkills ?? [], input.expertSkills ?? []);
  errors.push(...validateChoices(choices, { expertise: input.expertise, languages: input.languages }, input.knownLanguages ?? []));

  const scores = { ...input.scores };
  for (const [a, v] of Object.entries(asiApplied) as [Ability, number][]) scores[a] += v;
  // Dayanıklılık artışı geriye dönük CP'yi de etkiler
  const oldCon = abilityModifier(input.scores.con);
  const newCon = abilityModifier(scores.con);
  const retroactive = (newCon - oldCon) * input.currentLevel;
  const perLevel = Math.max(1, averageHitDie(cls.hitDie) + newCon) + (species?.hpPerLevel ?? 0);
  const draconic = input.subclassKey === "draconic" && newLevel >= 3 ? (newLevel === 3 ? 3 : 1) : 0;

  const newFeatures: FeatureRecord[] = [];
  for (const f of cls.features.filter((f) => f.level === newLevel && f.key !== "subclass")) {
    newFeatures.push({ sourceType: "class", sourceKey: cls.key, featureKey: f.key, name: f.name, description: f.description, levelGained: newLevel, usesMax: resolveUses(f.uses, newLevel, scores), recharge: f.recharge ?? null });
  }
  if (subclass) {
    for (const f of subclass.features.filter((f) => f.level === newLevel)) {
      newFeatures.push({ sourceType: "subclass", sourceKey: subclass.key, featureKey: f.key, name: f.name, description: f.description, levelGained: newLevel, usesMax: resolveUses(f.uses, newLevel, scores), recharge: f.recharge ?? null });
    }
  }
  if (species && newLevel === 5) {
    for (const t of species.traits.filter((t) => t.key === "draconic-flight" || t.key === "large-form")) {
      newFeatures.push({ sourceType: "species", sourceKey: species.key, featureKey: t.key, name: t.name, description: t.description, levelGained: 5, usesMax: typeof t.uses === "number" ? t.uses : null, recharge: t.recharge ?? null });
    }
  }

  return {
    newLevel,
    hpGain: perLevel + retroactive + draconic,
    newFeatures,
    spellSlots: spellSlotsFor(cls.casterType, newLevel),
    needsSubclass,
    needsAsi,
    asiApplied,
    choices,
    errors,
  };
}
