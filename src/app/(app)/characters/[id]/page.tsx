import { notFound } from "next/navigation";
import { requireUser } from "@/server/auth";
import { characterInclude, sheetFor } from "@/server/characters";
import { db } from "@/server/db";
import { CLASSES } from "@/content/srd/classes";
import { maxSpellLevel } from "@/engine/spellcasting";
import { CharacterSheet } from "@/components/character/CharacterSheet";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await db.character.findUnique({ where: { id }, select: { name: true } });
  return { title: c?.name ?? "Karakter" };
}

export default async function CharacterPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const character = await db.character.findFirst({ where: { id, ownerId: user.id }, include: characterInclude });
  if (!character) notFound();

  const sheet = sheetFor(character);
  const cls = CLASSES[character.classes[0]?.classKey ?? ""];
  const maxLevel = cls ? maxSpellLevel(cls.casterType, character.level) : 0;

  const [allSpells, catalog, rolls] = await Promise.all([
    cls && cls.casterType !== "none"
      ? db.spell.findMany({ where: { level: { lte: maxLevel }, OR: [{ ownerId: null }, { ownerId: user.id }] }, orderBy: [{ level: "asc" }, { name: "asc" }] })
      : Promise.resolve([]),
    db.item.findMany({ where: { OR: [{ ownerId: null }, { ownerId: user.id }] }, select: { id: true, name: true, nameEn: true, category: true }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
    db.diceRoll.findMany({ where: { userId: user.id, characterId: character.id }, orderBy: { createdAt: "desc" }, take: 12 }),
  ]);
  const classSpells = allSpells.filter((s) => (s.classes as string[]).includes(cls?.key ?? ""));

  return <CharacterSheet character={character} sheet={sheet} classSpells={classSpells} catalog={catalog} rolls={rolls} />;
}
