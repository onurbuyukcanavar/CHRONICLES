// Karakter sayfası türetimi: veritabanı anlık görüntüsünden tüm hesaplanmış değerler.
import { ABILITIES, SKILLS, SKILL_KEYS, type Ability, type Skill } from "@/content/srd/core";
import { CLASSES } from "@/content/srd/classes";
import { SPECIES } from "@/content/srd/species";
import { WEAPONS, type WeaponDef } from "@/content/srd/equipment";
import {
  abilityModifier, armorClass, carryingCapacity, passiveScore, proficiencyBonus, skillModifier,
  spellAttackBonus, spellSaveDc, xpForNextLevel, type AbilityScores,
} from "./rules";
import { speciesDarkvision, speciesResistances, speciesSpeed } from "./character";

export interface SnapshotItem {
  id: string;
  quantity: number;
  equipped: boolean;
  attuned: boolean;
  item: {
    key: string | null;
    name: string;
    category: string;
    weightLb: number;
    armorCategory: string | null;
    baseAc: number | null;
    dexCap: number | null;
    strengthReq: number | null;
    stealthDisadvantage: boolean;
    damageDice: string | null;
    damageType: string | null;
    versatileDice: string | null;
    weaponCategory: string | null;
    rangeType: string | null;
    rangeNormal: number | null;
    rangeLong: number | null;
    properties: unknown;
    mastery: string | null;
    requiresAttunement: boolean;
    effects: unknown;
  } | null;
}

export interface CharacterSnapshot {
  level: number;
  speciesKey: string;
  speciesOption: string | null;
  size: string;
  exhaustion: number;
  xp: number;
  abilities: { ability: string; baseScore: number; bonus: number }[];
  classes: { classKey: string; subclassKey: string | null; level: number }[];
  proficiencies: { type: string; key: string; expertise: boolean }[];
  features: { featureKey: string; sourceKey: string; sourceType: string }[];
  inventory: SnapshotItem[];
  conditions: { condition: string }[];
}

export interface AttackLine {
  itemId: string;
  name: string;
  attackBonus: number;
  damage: string;
  damageType: string;
  range: string;
  properties: string[];
  mastery: string | null;
  proficient: boolean;
}

export function scoresFromSnapshot(s: CharacterSnapshot): AbilityScores {
  const out = {} as AbilityScores;
  for (const a of ABILITIES) {
    const row = s.abilities.find((r) => r.ability === a);
    out[a] = row ? row.baseScore + row.bonus : 10;
  }
  return out;
}

function weaponProficient(profKeys: Set<string>, w: { weaponCategory: string | null; properties: string[] }) {
  if (w.weaponCategory === "simple") return profKeys.has("simple");
  if (profKeys.has("martial")) return true;
  if (profKeys.has("martial-light") && w.properties.includes("light")) return true;
  if (profKeys.has("martial-finesse-light") && (w.properties.includes("light") || w.properties.includes("finesse"))) return true;
  return false;
}

export function computeSheet(s: CharacterSnapshot) {
  const scores = scoresFromSnapshot(s);
  const mods = Object.fromEntries(ABILITIES.map((a) => [a, abilityModifier(scores[a])])) as Record<Ability, number>;
  const pb = proficiencyBonus(s.level);
  const primary = s.classes[0];
  const cls = primary ? CLASSES[primary.classKey] : undefined;
  const species = SPECIES[s.speciesKey];
  const featureKeys = new Set(s.features.map((f) => f.featureKey));

  const prof = (type: string) => new Set(s.proficiencies.filter((p) => p.type === type).map((p) => p.key));
  const saveProfs = prof("save");
  const weaponProfs = prof("weapon");
  const armorProfs = prof("armor");
  const skillRows = s.proficiencies.filter((p) => p.type === "skill");
  const jack = featureKeys.has("jack-of-all-trades");

  // Bitkinlik: d20 Testlerine -2×seviye
  const exhaustionPenalty = -2 * s.exhaustion;

  const savingThrows = ABILITIES.map((a) => ({
    ability: a,
    proficient: saveProfs.has(a),
    modifier: mods[a] + (saveProfs.has(a) ? pb : 0),
  }));

  const skills = SKILL_KEYS.map((k: Skill) => {
    const row = skillRows.find((r) => r.key === k);
    const ab = SKILLS[k].ability as Ability;
    return {
      key: k,
      ability: ab,
      proficient: !!row,
      expertise: !!row?.expertise,
      modifier: skillModifier({ abilityScore: scores[ab], proficient: !!row, expertise: row?.expertise, halfProficiency: jack, level: s.level }),
    };
  });

  // Zırh
  const equipped = s.inventory.filter((i) => i.equipped && i.item);
  const armorItem = equipped.find((i) => i.item!.category === "armor" && i.item!.armorCategory && i.item!.armorCategory !== "shield");
  const shieldItem = equipped.find((i) => i.item!.armorCategory === "shield");
  const warnings: string[] = [];
  let acBonus = 0;
  for (const i of equipped) {
    const eff = (i.item!.effects ?? {}) as { acBonus?: number };
    if (eff.acBonus && (!i.item!.requiresAttunement || i.attuned)) acBonus += eff.acBonus;
  }
  if (armorItem && featureKeys.has("defense")) acBonus += 1;
  const unarmoredMod =
    cls?.unarmoredDefense && !armorItem ? mods[cls.unarmoredDefense] : null;
  const ac = armorClass({
    dexMod: mods.dex,
    armor: armorItem
      ? { baseAc: armorItem.item!.baseAc ?? 10, category: armorItem.item!.armorCategory as "light" | "medium" | "heavy", dexCap: armorItem.item!.armorCategory === "heavy" ? 0 : armorItem.item!.dexCap }
      : null,
    shield: !!shieldItem,
    unarmoredDefenseMod: unarmoredMod,
    unarmoredAllowsShield: cls?.key !== "monk",
    bonuses: acBonus,
  });
  if (armorItem && !armorProfs.has(armorItem.item!.armorCategory!))
    warnings.push(`${armorItem.item!.name} için yeterliliğin yok: Güç/Çeviklik d20 Testlerinde dezavantaj, büyü yapamazsın.`);
  if (shieldItem && !armorProfs.has("shield")) warnings.push("Kalkan yeterliliğin yok.");

  let speed = species ? speciesSpeed(species, s.speciesOption ?? undefined) : 30;
  if (armorItem?.item!.strengthReq && scores.str < armorItem.item!.strengthReq) {
    speed -= 10;
    warnings.push(`${armorItem.item!.name} için Güç ${armorItem.item!.strengthReq} gerekli: hızın 10 ft azaldı.`);
  }
  if (cls?.key === "barbarian" && s.level >= 5 && armorItem?.item!.armorCategory !== "heavy") speed += 10;
  if (cls?.key === "monk" && s.level >= 2 && !armorItem && !shieldItem) {
    const bonus = s.level >= 18 ? 30 : s.level >= 14 ? 25 : s.level >= 10 ? 20 : s.level >= 6 ? 15 : 10;
    speed += bonus;
  }
  speed = Math.max(0, speed - 5 * s.exhaustion);

  // Saldırılar
  const attacks: AttackLine[] = [];
  const monkDie = s.level >= 17 ? "1d12" : s.level >= 11 ? "1d10" : s.level >= 5 ? "1d8" : "1d6";
  for (const i of equipped.filter((i) => i.item!.category === "weapon")) {
    const it = i.item!;
    const props = Array.isArray(it.properties) ? (it.properties as string[]) : [];
    const finesse = props.includes("finesse");
    const ranged = it.rangeType === "ranged";
    const isMonkWeapon = cls?.key === "monk" && (it.weaponCategory === "simple" || props.includes("light"));
    const ability: Ability = ranged ? "dex" : finesse || isMonkWeapon ? (mods.dex >= mods.str ? "dex" : "str") : "str";
    const proficient = weaponProficient(weaponProfs, { weaponCategory: it.weaponCategory, properties: props });
    const archery = ranged && featureKeys.has("archery") ? 2 : 0;
    const dmgMod = mods[ability];
    let dice = it.damageDice ?? "1";
    if (isMonkWeapon && compareDie(monkDie, dice) > 0) dice = monkDie;
    attacks.push({
      itemId: i.id,
      name: it.name,
      attackBonus: mods[ability] + (proficient ? pb : 0) + archery + exhaustionPenalty,
      damage: `${dice}${dmgMod === 0 ? "" : dmgMod > 0 ? `+${dmgMod}` : dmgMod}`,
      damageType: it.damageType ?? "bludgeoning",
      range: it.rangeNormal ? `${it.rangeNormal}/${it.rangeLong} ft` : props.includes("reach") ? "10 ft" : "5 ft",
      properties: props,
      mastery: it.mastery,
      proficient,
    });
  }
  // Silahsız vuruş
  const unarmedDie = cls?.key === "monk" ? monkDie : null;
  attacks.push({
    itemId: "unarmed",
    name: "Silahsız Vuruş",
    attackBonus: (cls?.key === "monk" ? Math.max(mods.str, mods.dex) : mods.str) + pb + exhaustionPenalty,
    damage: unarmedDie ? `${unarmedDie}+${Math.max(mods.str, mods.dex)}` : `${Math.max(1, 1 + mods.str)}`,
    damageType: "bludgeoning",
    range: "5 ft",
    properties: [],
    mastery: null,
    proficient: true,
  });

  // Büyü
  const castAbility = cls?.spellcastingAbility;
  const spellcasting = castAbility
    ? { ability: castAbility, saveDc: spellSaveDc(scores[castAbility], s.level), attackBonus: spellAttackBonus(scores[castAbility], s.level) }
    : null;

  // Taşıma
  const totalWeight = s.inventory.reduce((sum, i) => sum + (i.item?.weightLb ?? 0) * i.quantity, 0);
  const capacity = carryingCapacity(scores.str, s.size) * (featureKeys.has("powerful-build") ? 2 : 1);
  if (totalWeight > capacity) warnings.push("Taşıma kapasiteni aştın: hızın 5 ft'e düşer.");

  const perception = skills.find((x) => x.key === "perception")!.modifier;
  const initiativeBonus = mods.dex + (featureKeys.has("alert") ? pb : 0);

  return {
    scores,
    mods,
    proficiencyBonus: pb,
    savingThrows,
    skills,
    armorClass: ac.ac,
    acFormula: ac.formula,
    initiative: initiativeBonus,
    speed: totalWeight > capacity ? 5 : speed,
    darkvision: species ? speciesDarkvision(species, s.speciesOption ?? undefined) : 0,
    resistances: species ? speciesResistances(species, s.speciesOption ?? undefined) : [],
    passivePerception: passiveScore(perception),
    passiveInsight: passiveScore(skills.find((x) => x.key === "insight")!.modifier),
    passiveInvestigation: passiveScore(skills.find((x) => x.key === "investigation")!.modifier),
    hitDie: cls?.hitDie ?? 8,
    attacks,
    spellcasting,
    totalWeight: Math.round(totalWeight * 100) / 100,
    capacity,
    nextLevelXp: xpForNextLevel(s.level),
    warnings,
    exhaustionPenalty,
  };
}

function compareDie(a: string, b: string) {
  const sides = (x: string) => parseInt(x.split("d")[1] ?? "0", 10) * parseInt(x.split("d")[0] || "1", 10);
  return sides(a) - sides(b);
}

export type ComputedSheet = ReturnType<typeof computeSheet>;

export function weaponDefToItem(wd: WeaponDef) {
  return wd;
}
export { WEAPONS };
