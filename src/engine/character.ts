// CHARACTER ENGINE — karakter oluşturma doğrulaması ve türetilmiş istatistikler.
// İstemci yalnızca seçimlerini gönderir; tüm sayısal değerler burada hesaplanır.
import { ABILITIES, ABILITY_INFO, LANGUAGES, SKILLS, SKILL_KEYS, type Ability, type Skill } from "@/content/srd/core";
import { CLASSES, type ClassDef, type ClassFeatureDef } from "@/content/srd/classes";
import { SPECIES, type SpeciesDef } from "@/content/srd/species";
import { BACKGROUNDS, FEATS } from "@/content/srd/backgrounds";
import { SPELL_BY_KEY } from "@/content/srd/spells";
import {
  abilityModifier, applyBonuses, maxHitPoints, proficiencyBonus, validateBackgroundBonus,
  validatePointBuy, validateRolledScores, validateStandardArray, type AbilityScores,
} from "./rules";
import { maxSpellLevel, spellSlotsFor } from "./spellcasting";
import { choicesForLevel, validateChoices } from "./choices";

export interface CharacterCreationInput {
  name: string;
  pronouns?: string;
  age?: string;
  height?: string;
  appearance?: string;
  hair?: string;
  eyes?: string;
  skin?: string;
  distinguishingMarks?: string;
  description?: string;
  alignment?: string;

  speciesKey: string;
  speciesOption?: string;
  size?: string;
  speciesSkills?: Skill[];
  /** İnsan: Çok Yönlü özelliği ile seçilen köken özelliği */
  versatileFeat?: string;
  /** Becerili (Skilled) özelliği seçildiyse 3 beceri */
  skilledSkills?: Skill[];

  classKey: string;
  classSkills: Skill[];
  fightingStyle?: string;
  /** 1. seviyede Uzmanlık veren sınıflar (Düzenbaz) için seçilen beceriler */
  expertise?: Skill[];

  backgroundKey: string;
  backgroundBonus: Partial<Record<Ability, number>>;

  abilityMethod: "standard" | "pointbuy" | "roll";
  baseScores: AbilityScores;
  /** roll yönteminde sunucu imzalı atış havuzu */
  rolledPool?: number[];

  languages: string[];

  classEquipment: "package" | "gold";
  backgroundEquipment: "package" | "gold";

  cantrips: string[];
  spells: string[];
  /** Büyüye Giriş (Magic Initiate) seçimleri */
  initiateCantrips?: string[];
  initiateSpell?: string;

  personalityTraits?: string;
  ideals?: string;
  bonds?: string;
  flaws?: string;
  motivations?: string;
  fears?: string;
  family?: string;
  relationships?: string;
  goals?: string;
  backstory?: string;
}

export interface ProficiencyRecord {
  type: "skill" | "save" | "tool" | "weapon" | "armor" | "language";
  key: string;
  expertise?: boolean;
  source: string;
}

export interface FeatureRecord {
  sourceType: "species" | "class" | "subclass" | "background" | "feat";
  sourceKey: string;
  featureKey: string;
  name: string;
  description: string;
  levelGained: number;
  usesMax: number | null;
  recharge: string | null;
}

export interface SpellRecord {
  spellKey: string;
  classKey: string;
  prepared: boolean;
  alwaysPrepared: boolean;
  inSpellbook: boolean;
  source: string;
}

export interface BuiltCharacter {
  level: number;
  size: string;
  abilities: { ability: Ability; baseScore: number; bonus: number }[];
  finalScores: AbilityScores;
  maxHp: number;
  proficiencies: ProficiencyRecord[];
  features: FeatureRecord[];
  spellSlots: { slotLevel: number; max: number; isPact: boolean }[];
  spells: SpellRecord[];
  items: { key: string; qty: number }[];
  gp: number;
  originFeatKey: string;
  heroicInspiration: boolean;
}

export class CharacterValidationError extends Error {
  constructor(public errors: string[]) {
    super(errors.join("; "));
  }
}

export function resolveUses(uses: ClassFeatureDef["uses"], level: number, scores: AbilityScores): number | null {
  if (uses == null) return null;
  if (typeof uses === "number") return uses;
  if (uses === "prof") return proficiencyBonus(level);
  if (Array.isArray(uses)) return uses[level - 1] ?? null;
  return Math.max(1, abilityModifier(scores[uses]));
}

function speciesDarkvision(sp: SpeciesDef, option?: string) {
  const opt = sp.options?.choices.find((c) => c.key === option);
  return opt?.darkvision ?? sp.darkvision;
}

export function speciesSpeed(sp: SpeciesDef, option?: string) {
  const opt = sp.options?.choices.find((c) => c.key === option);
  return opt?.speed ?? sp.speed;
}

export function speciesResistances(sp: SpeciesDef, option?: string): string[] {
  const opt = sp.options?.choices.find((c) => c.key === option);
  return [...sp.resistances, ...(opt?.resistance ? [opt.resistance] : [])];
}

export { speciesDarkvision };

/** Seçimlerin tamamını doğrular. Hata listesi boşsa giriş geçerlidir. */
export function validateCreation(input: CharacterCreationInput): string[] {
  const errors: string[] = [];
  const species = SPECIES[input.speciesKey];
  const cls = CLASSES[input.classKey];
  const bg = BACKGROUNDS[input.backgroundKey];

  if (!input.name?.trim()) errors.push("Karakter adı gerekli");
  if (input.name && input.name.length > 60) errors.push("Karakter adı en fazla 60 karakter olabilir");
  if (!species) errors.push("Geçersiz tür");
  if (!cls) errors.push("Geçersiz sınıf");
  if (!bg) errors.push("Geçersiz geçmiş");
  if (!species || !cls || !bg) return errors;

  // Tür
  if (species.options && !species.options.choices.some((c) => c.key === input.speciesOption))
    errors.push(`${species.options.label} seçilmeli`);
  const size = input.size ?? species.sizes[0];
  if (!species.sizes.includes(size as never)) errors.push("Bu tür için geçersiz boyut");

  // Yetenek puanları
  const methodCheck =
    input.abilityMethod === "standard"
      ? validateStandardArray(input.baseScores)
      : input.abilityMethod === "pointbuy"
        ? validatePointBuy(input.baseScores)
        : validateRolledScores(input.baseScores, input.rolledPool ?? []);
  errors.push(...methodCheck.errors);
  errors.push(...validateBackgroundBonus(input.backgroundBonus, bg.abilityOptions).errors);

  // Beceriler: geçmiş becerileri sabit; sınıf/tür seçimleri çakışmamalı
  const fixed = new Set<Skill>(bg.skills);
  const { count, from } = cls.skillChoices;
  const classPool = from === "any" ? SKILL_KEYS : from;
  if (input.classSkills.length !== count) errors.push(`${cls.name} için ${count} beceri seçilmeli`);
  for (const s of input.classSkills) {
    if (!classPool.includes(s)) errors.push(`${SKILLS[s]?.tr ?? s} ${cls.name} beceri listesinde değil`);
    if (fixed.has(s)) errors.push(`${SKILLS[s]?.tr ?? s} zaten geçmişten geliyor`);
  }
  if (new Set(input.classSkills).size !== input.classSkills.length) errors.push("Aynı beceri iki kez seçilemez");
  const taken = new Set<Skill>([...fixed, ...input.classSkills]);

  if (species.skillChoice) {
    const sk = input.speciesSkills ?? [];
    const pool = species.skillChoice.from === "any" ? SKILL_KEYS : species.skillChoice.from;
    if (sk.length !== species.skillChoice.count) errors.push(`${species.name} için ${species.skillChoice.count} beceri seçilmeli`);
    for (const s of sk) {
      if (!pool.includes(s)) errors.push(`${SKILLS[s]?.tr ?? s} tür seçenekleri arasında değil`);
      if (taken.has(s)) errors.push(`${SKILLS[s]?.tr ?? s} zaten yeterli olduğun bir beceri`);
      taken.add(s);
    }
  }

  // İnsan: ek köken özelliği
  if (species.bonusOriginFeat) {
    const feat = FEATS[input.versatileFeat ?? ""];
    if (!feat || feat.category !== "origin") errors.push("Çok Yönlü için bir köken özelliği seçilmeli");
    if (feat && !feat.repeatable && feat.key === bg.originFeat) errors.push("Bu köken özelliği zaten geçmişten geliyor");
    if (feat?.key === "skilled") {
      const ss = input.skilledSkills ?? [];
      if (ss.length !== 3) errors.push("Becerili özelliği için 3 beceri seçilmeli");
      for (const s of ss) {
        if (taken.has(s)) errors.push(`${SKILLS[s]?.tr ?? s} zaten seçili`);
        taken.add(s);
      }
    }
    if (feat?.key === "magic-initiate") errors.push("Bu sürümde İnsan Çok Yönlü için Büyüye Giriş desteklenmiyor; Tetikte, Becerili veya Vahşi Saldırgan seç");
  }

  // 1. seviye özellik seçimleri (ör. Düzenbaz Uzmanlığı) — tüm yeterli beceriler arasından
  const pending = choicesForLevel(cls, 1, [...taken], []);
  errors.push(...validateChoices({ ...pending, languages: 0 }, { expertise: input.expertise }, []));

  // Diller: Ortak + 2 standart dil
  const std = Object.keys(LANGUAGES.standard).filter((l) => l !== "common");
  if (input.languages.length !== 2) errors.push("Ortak Dil dışında 2 standart dil seçilmeli");
  for (const l of input.languages) if (!std.includes(l)) errors.push(`Geçersiz dil: ${l}`);
  if (new Set(input.languages).size !== input.languages.length) errors.push("Aynı dil iki kez seçilemez");

  // Dövüş stili (1. seviyede yalnızca Savaşçı)
  if (cls.key === "fighter") {
    const fs = FEATS[input.fightingStyle ?? ""];
    if (!fs || fs.category !== "fighting-style") errors.push("Savaşçı için bir Dövüş Stili seçilmeli");
  }

  // Büyüler
  errors.push(...validateSpellChoices(cls, input));
  if (bg.originFeat === "magic-initiate" && bg.featOption) {
    errors.push(...validateInitiate(bg.featOption, input.initiateCantrips ?? [], input.initiateSpell));
  }
  return errors;
}

function validateSpellChoices(cls: ClassDef, input: CharacterCreationInput): string[] {
  const errors: string[] = [];
  const level = 1;
  const cantripCount = cls.cantripsKnown?.[level - 1] ?? 0;
  const prepCount = cls.preparedSpells?.[level - 1] ?? 0;
  const maxLvl = maxSpellLevel(cls.casterType, level);
  if (cls.casterType === "none") {
    if (input.cantrips.length || input.spells.length) errors.push(`${cls.name} büyü kullanmaz`);
    return errors;
  }
  if (input.cantrips.length !== cantripCount) errors.push(`${cantripCount} cantrip seçilmeli`);
  for (const k of input.cantrips) {
    const sp = SPELL_BY_KEY[k];
    if (!sp || sp.level !== 0 || !sp.classes.includes(cls.key)) errors.push(`Geçersiz cantrip: ${k}`);
  }
  // Büyücü: büyü kitabına 6 büyü yazılır, bunlardan hazırlanan sayısı kadarı hazırlanır.
  const expected = cls.key === "wizard" ? 6 : prepCount;
  if (input.spells.length !== expected) errors.push(`${expected} adet 1. seviye büyü seçilmeli`);
  for (const k of input.spells) {
    const sp = SPELL_BY_KEY[k];
    if (!sp || sp.level < 1 || sp.level > maxLvl || !sp.classes.includes(cls.key)) errors.push(`Geçersiz büyü: ${k}`);
  }
  if (new Set([...input.cantrips, ...input.spells]).size !== input.cantrips.length + input.spells.length)
    errors.push("Aynı büyü iki kez seçilemez");
  return errors;
}

function validateInitiate(list: string, cantrips: string[], spell?: string): string[] {
  const errors: string[] = [];
  if (cantrips.length !== 2) errors.push("Büyüye Giriş için 2 cantrip seçilmeli");
  for (const k of cantrips) {
    const sp = SPELL_BY_KEY[k];
    if (!sp || sp.level !== 0 || !sp.classes.includes(list)) errors.push(`Büyüye Giriş için geçersiz cantrip: ${k}`);
  }
  const sp = SPELL_BY_KEY[spell ?? ""];
  if (!sp || sp.level !== 1 || !sp.classes.includes(list)) errors.push("Büyüye Giriş için bir 1. seviye büyü seçilmeli");
  return errors;
}

/** Geçerli girdiden kalıcı karakter kaydını üretir. */
export function buildCharacter(input: CharacterCreationInput): BuiltCharacter {
  const errors = validateCreation(input);
  if (errors.length) throw new CharacterValidationError(errors);

  const species = SPECIES[input.speciesKey];
  const cls = CLASSES[input.classKey];
  const bg = BACKGROUNDS[input.backgroundKey];
  const level = 1;

  const finalScores = applyBonuses(input.baseScores, input.backgroundBonus);
  const abilities = ABILITIES.map((a) => ({ ability: a, baseScore: input.baseScores[a], bonus: input.backgroundBonus[a] ?? 0 }));
  const conMod = abilityModifier(finalScores.con);
  const maxHp = maxHitPoints(cls.hitDie, level, conMod, species.hpPerLevel ?? 0);

  // Yeterlilikler
  const profs: ProficiencyRecord[] = [];
  const addProf = (p: ProficiencyRecord) => {
    if (!profs.some((x) => x.type === p.type && x.key === p.key)) profs.push(p);
  };
  cls.savingThrows.forEach((a) => addProf({ type: "save", key: a, source: `class:${cls.key}` }));
  bg.skills.forEach((s) => addProf({ type: "skill", key: s, source: `background:${bg.key}` }));
  input.classSkills.forEach((s) => addProf({ type: "skill", key: s, source: `class:${cls.key}` }));
  (input.speciesSkills ?? []).forEach((s) => addProf({ type: "skill", key: s, source: `species:${species.key}` }));
  (input.skilledSkills ?? []).forEach((s) => addProf({ type: "skill", key: s, source: "feat:skilled" }));
  for (const s of input.expertise ?? []) {
    const p = profs.find((x) => x.type === "skill" && x.key === s);
    if (p) p.expertise = true;
  }
  cls.weaponProficiencies.forEach((w) => addProf({ type: "weapon", key: w, source: `class:${cls.key}` }));
  cls.armorProficiencies.forEach((a) => addProf({ type: "armor", key: a, source: `class:${cls.key}` }));
  cls.toolProficiencies.forEach((t) => addProf({ type: "tool", key: t, source: `class:${cls.key}` }));
  addProf({ type: "tool", key: bg.tool, source: `background:${bg.key}` });
  addProf({ type: "language", key: "common", source: "origin" });
  input.languages.forEach((l) => addProf({ type: "language", key: l, source: "origin" }));
  if (cls.key === "rogue") addProf({ type: "language", key: "thievesCant", source: "class:rogue" });
  if (cls.key === "druid") addProf({ type: "language", key: "druidic", source: "class:druid" });

  // Özellikler
  const features: FeatureRecord[] = [];
  for (const t of species.traits) {
    if (t.key === "draconic-flight" || t.key === "large-form") continue; // 5. seviyede açılır
    features.push({
      sourceType: "species", sourceKey: species.key, featureKey: t.key, name: t.name, description: t.description,
      levelGained: 1, usesMax: resolveUses(t.uses, level, finalScores), recharge: t.recharge ?? null,
    });
  }
  if (species.options && input.speciesOption) {
    const opt = species.options.choices.find((c) => c.key === input.speciesOption)!;
    features.push({
      sourceType: "species", sourceKey: species.key, featureKey: `option-${opt.key}`, name: `${species.options.label}: ${opt.name}`,
      description: opt.description, levelGained: 1, usesMax: null, recharge: null,
    });
  }
  for (const f of cls.features.filter((f) => f.level <= level)) {
    features.push({
      sourceType: "class", sourceKey: cls.key, featureKey: f.key, name: f.name, description: f.description,
      levelGained: f.level, usesMax: resolveUses(f.uses, level, finalScores), recharge: f.recharge ?? null,
    });
  }
  const addFeat = (key: string, note?: string) => {
    const feat = FEATS[key];
    if (!feat) return;
    features.push({
      sourceType: "feat", sourceKey: key, featureKey: key, name: feat.name + (note ? ` (${note})` : ""),
      description: feat.description, levelGained: 1, usesMax: key === "magic-initiate" ? 1 : null,
      recharge: key === "magic-initiate" ? "long" : null,
    });
  };
  addFeat(bg.originFeat, bg.featOption ? CLASSES[bg.featOption]?.name : undefined);
  if (species.bonusOriginFeat && input.versatileFeat) addFeat(input.versatileFeat);
  if (input.fightingStyle && cls.key === "fighter") addFeat(input.fightingStyle);

  // Büyüler
  const spells: SpellRecord[] = [];
  const prepCount = cls.preparedSpells?.[0] ?? 0;
  input.cantrips.forEach((k) => spells.push({ spellKey: k, classKey: cls.key, prepared: true, alwaysPrepared: true, inSpellbook: false, source: "class" }));
  input.spells.forEach((k, i) =>
    spells.push({
      spellKey: k, classKey: cls.key,
      prepared: cls.key === "wizard" ? i < prepCount : true,
      alwaysPrepared: false, inSpellbook: cls.key === "wizard", source: "class",
    }),
  );
  const optCantrip = species.options?.choices.find((c) => c.key === input.speciesOption)?.cantrip;
  if (optCantrip && SPELL_BY_KEY[optCantrip]) spells.push({ spellKey: optCantrip, classKey: "species", prepared: true, alwaysPrepared: true, inSpellbook: false, source: "species" });
  if (species.key === "tiefling") spells.push({ spellKey: "thaumaturgy", classKey: "species", prepared: true, alwaysPrepared: true, inSpellbook: false, source: "species" });
  if (bg.originFeat === "magic-initiate" && bg.featOption) {
    (input.initiateCantrips ?? []).forEach((k) => spells.push({ spellKey: k, classKey: `feat:${bg.featOption}`, prepared: true, alwaysPrepared: true, inSpellbook: false, source: "feat" }));
    if (input.initiateSpell) spells.push({ spellKey: input.initiateSpell, classKey: `feat:${bg.featOption}`, prepared: true, alwaysPrepared: true, inSpellbook: false, source: "feat" });
  }
  if (cls.key === "ranger") spells.push({ spellKey: "hunters-mark", classKey: "ranger", prepared: true, alwaysPrepared: true, inSpellbook: false, source: "feature" });
  // Aynı büyü ve sınıf çiftini tekilleştir
  const uniqSpells = spells.filter((s, i) => spells.findIndex((x) => x.spellKey === s.spellKey && x.classKey === s.classKey) === i);

  // Ekipman
  const items: { key: string; qty: number }[] = [];
  let gp = 0;
  if (input.classEquipment === "package") {
    cls.startingEquipment.items.forEach((it) => items.push({ key: it.key, qty: it.qty ?? 1 }));
    gp += cls.startingEquipment.gp;
  } else gp += cls.startingGoldAlternative;
  if (input.backgroundEquipment === "package") {
    bg.equipment.items.forEach((it) => items.push({ key: it.key, qty: it.qty ?? 1 }));
    gp += bg.equipment.gp;
  } else gp += bg.goldAlternative;
  const merged: { key: string; qty: number }[] = [];
  for (const it of items) {
    const ex = merged.find((m) => m.key === it.key);
    if (ex) ex.qty += it.qty;
    else merged.push({ ...it });
  }

  return {
    level,
    size: input.size ?? species.sizes[0],
    abilities,
    finalScores,
    maxHp,
    proficiencies: profs,
    features,
    spellSlots: spellSlotsFor(cls.casterType, level),
    spells: uniqSpells,
    items: merged,
    gp,
    originFeatKey: bg.originFeat,
    heroicInspiration: species.key === "human",
  };
}

export function abilityLabel(a: Ability) {
  return ABILITY_INFO[a].tr;
}
