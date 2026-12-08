import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { ApiError, notFound } from "./api";
import { buildCharacter, type CharacterCreationInput } from "@/engine/character";
import { computeSheet, type CharacterSnapshot } from "@/engine/sheet";

export const characterInclude = {
  abilities: true,
  classes: true,
  features: { orderBy: [{ levelGained: "asc" }, { name: "asc" }] },
  proficiencies: true,
  inventory: { include: { item: true }, orderBy: { createdAt: "asc" } },
  spells: { include: { spell: true } },
  spellSlots: { orderBy: { slotLevel: "asc" } },
  conditions: true,
} satisfies Prisma.CharacterInclude;

export type FullCharacter = Prisma.CharacterGetPayload<{ include: typeof characterInclude }>;

/** Sahiplik kontrolüyle karakter yükler. Başkasının karakteri "bulunamadı" olarak döner (varlık sızdırmaz). */
export async function getOwnedCharacter(id: string, userId: string): Promise<FullCharacter> {
  const c = await db.character.findFirst({ where: { id, ownerId: userId }, include: characterInclude });
  if (!c) throw notFound("Karakter");
  return c;
}

export function toSnapshot(c: FullCharacter): CharacterSnapshot {
  return {
    level: c.level,
    speciesKey: c.speciesKey,
    speciesOption: c.speciesOption,
    size: c.size,
    exhaustion: c.exhaustion,
    xp: c.xp,
    abilities: c.abilities,
    classes: c.classes.map((k) => ({ classKey: k.classKey, subclassKey: k.subclassKey, level: k.level })),
    proficiencies: c.proficiencies,
    features: c.features,
    inventory: c.inventory.map((i) => ({ id: i.id, quantity: i.quantity, equipped: i.equipped, attuned: i.attuned, item: i.item })),
    conditions: c.conditions,
  };
}

export function sheetFor(c: FullCharacter) {
  return computeSheet(toSnapshot(c));
}

export async function createCharacter(userId: string, input: CharacterCreationInput) {
  const built = buildCharacter(input); // doğrulama hatasında CharacterValidationError fırlatır

  const itemKeys = built.items.map((i) => i.key);
  const spellKeys = built.spells.map((s) => s.spellKey);
  const [items, spells] = await Promise.all([
    db.item.findMany({ where: { key: { in: itemKeys } }, select: { id: true, key: true, category: true, armorCategory: true } }),
    db.spell.findMany({ where: { key: { in: spellKeys } }, select: { id: true, key: true } }),
  ]);
  const missing = itemKeys.filter((k) => !items.some((i) => i.key === k));
  if (missing.length) throw new ApiError(500, `Katalogda eksik eşyalar (seed çalıştırıldı mı?): ${missing.join(", ")}`);

  // Başlangıçta: ilk zırh, kalkan ve ilk silah kuşanılır
  let armorDone = false;
  let shieldDone = false;
  let weaponDone = false;
  const inventory = built.items.map((it) => {
    const row = items.find((i) => i.key === it.key)!;
    let equipped = false;
    if (row.category === "armor" && !armorDone) equipped = armorDone = true;
    else if (row.category === "shield" && !shieldDone) equipped = shieldDone = true;
    else if (row.category === "weapon" && !weaponDone) equipped = weaponDone = true;
    return { itemId: row.id, quantity: it.qty, equipped };
  });

  const character = await db.$transaction(async (tx) => {
    const c = await tx.character.create({
      data: {
        ownerId: userId,
        name: input.name.trim(),
        pronouns: input.pronouns, age: input.age, height: input.height, appearance: input.appearance, hair: input.hair,
        eyes: input.eyes, skin: input.skin, distinguishingMarks: input.distinguishingMarks, description: input.description,
        alignment: input.alignment,
        speciesKey: input.speciesKey, speciesOption: input.speciesOption ?? null, size: built.size,
        backgroundKey: input.backgroundKey, originFeatKey: built.originFeatKey,
        level: built.level, xp: 0, abilityMethod: input.abilityMethod,
        maxHp: built.maxHp, currentHp: built.maxHp, heroicInspiration: built.heroicInspiration, gp: built.gp,
        personalityTraits: input.personalityTraits, ideals: input.ideals, bonds: input.bonds, flaws: input.flaws,
        motivations: input.motivations, fears: input.fears, family: input.family, relationships: input.relationships,
        goals: input.goals, backstory: input.backstory,
        abilities: { create: built.abilities },
        classes: { create: [{ classKey: input.classKey, level: 1, isPrimary: true, options: input.fightingStyle ? { fightingStyle: input.fightingStyle } : undefined }] },
        proficiencies: { create: built.proficiencies.map((p) => ({ type: p.type, key: p.key, expertise: !!p.expertise, source: p.source })) },
        features: { create: built.features.map((f) => ({ ...f, usesSpent: 0 })) },
        spellSlots: { create: built.spellSlots.map((s) => ({ ...s, used: 0 })) },
        inventory: { create: inventory },
        spells: {
          create: built.spells
            .map((s) => ({ ...s, spellId: spells.find((x) => x.key === s.spellKey)?.id }))
            .filter((s) => s.spellId)
            .map((s) => ({ spellId: s.spellId!, classKey: s.classKey, prepared: s.prepared, alwaysPrepared: s.alwaysPrepared, inSpellbook: s.inSpellbook, source: s.source })),
        },
      },
    });
    await tx.auditLog.create({ data: { userId, action: "character.create", entityType: "Character", entityId: c.id, data: { classKey: input.classKey, speciesKey: input.speciesKey } } });
    return c;
  });
  return character;
}

export async function audit(userId: string, action: string, entityId: string, data?: Prisma.InputJsonValue) {
  await db.auditLog.create({ data: { userId, action, entityType: "Character", entityId, data } });
}
