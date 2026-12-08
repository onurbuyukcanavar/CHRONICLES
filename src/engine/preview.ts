// Karakter oluşturma sırasında canlı önizleme: veritabanı olmadan, katalog verisinden sayfa üretir.
// Sunucu, kaydederken aynı motorla her şeyi yeniden hesaplar; önizleme yalnızca görseldir.
import { ARMOR, GEAR, WEAPONS } from "@/content/srd/equipment";
import { buildCharacter, validateCreation, type CharacterCreationInput } from "./character";
import { computeSheet, type CharacterSnapshot, type SnapshotItem } from "./sheet";

export function catalogItem(key: string): SnapshotItem["item"] {
  const w = WEAPONS.find((x) => x.key === key);
  const a = ARMOR.find((x) => x.key === key);
  const g = GEAR.find((x) => x.key === key);
  return {
    key,
    name: w?.name ?? a?.name ?? g?.name ?? key,
    category: w ? "weapon" : a ? (a.category === "shield" ? "shield" : "armor") : (g?.category ?? "gear"),
    weightLb: w?.weight ?? a?.weight ?? g?.weight ?? 0,
    armorCategory: a?.category ?? null,
    baseAc: a?.baseAc ?? null,
    dexCap: a?.dexCap ?? null,
    strengthReq: a?.strengthReq ?? null,
    stealthDisadvantage: a?.stealthDisadvantage ?? false,
    damageDice: w?.damage ?? null,
    damageType: w?.damageType ?? null,
    versatileDice: w?.versatile ?? null,
    weaponCategory: w?.category ?? null,
    rangeType: w?.range ?? null,
    rangeNormal: w?.normalRange ?? null,
    rangeLong: w?.longRange ?? null,
    properties: w?.properties ?? [],
    mastery: w?.mastery ?? null,
    requiresAttunement: g?.requiresAttunement ?? false,
    effects: g?.effects ?? null,
  };
}

export function previewCharacter(input: CharacterCreationInput) {
  const errors = validateCreation(input);
  if (errors.length) return { ok: false as const, errors };
  const built = buildCharacter(input);
  let armor = false, shield = false, weapon = false;
  const inventory: SnapshotItem[] = built.items.map((it, i) => {
    const item = catalogItem(it.key);
    let equipped = false;
    if (item?.category === "armor" && !armor) equipped = armor = true;
    else if (item?.category === "shield" && !shield) equipped = shield = true;
    else if (item?.category === "weapon" && !weapon) equipped = weapon = true;
    return { id: `p${i}`, quantity: it.qty, equipped, attuned: false, item };
  });
  const snap: CharacterSnapshot = {
    level: 1, speciesKey: input.speciesKey, speciesOption: input.speciesOption ?? null, size: built.size, exhaustion: 0, xp: 0,
    abilities: built.abilities,
    classes: [{ classKey: input.classKey, subclassKey: null, level: 1 }],
    proficiencies: built.proficiencies.map((p) => ({ type: p.type, key: p.key, expertise: !!p.expertise })),
    features: built.features.map((f) => ({ featureKey: f.featureKey, sourceKey: f.sourceKey, sourceType: f.sourceType })),
    inventory, conditions: [],
  };
  return { ok: true as const, built, sheet: computeSheet(snap), inventory };
}
