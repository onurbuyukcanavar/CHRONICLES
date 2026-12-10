import { notFound } from "next/navigation";
import { requireUser } from "@/server/auth";
import { characterInclude, sheetFor } from "@/server/characters";
import { db } from "@/server/db";
import { CLASSES } from "@/content/srd/classes";
import { SPECIES } from "@/content/srd/species";
import { BACKGROUNDS } from "@/content/srd/backgrounds";
import { ABILITIES, ABILITY_INFO } from "@/content/srd/core";
import { formatModifier } from "@/engine/dice";
import { CharacterCard, type CardData } from "@/components/character/CharacterCard";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await db.character.findUnique({ where: { id }, select: { name: true } });
  return { title: c ? `${c.name} — Kart` : "Karakter kartı" };
}

export default async function CharacterCardPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const c = await db.character.findFirst({ where: { id, ownerId: user.id }, include: characterInclude });
  if (!c) notFound();
  const sheet = sheetFor(c);
  const primary = c.classes[0];
  const cls = CLASSES[primary?.classKey ?? ""];
  const species = SPECIES[c.speciesKey];
  const option = c.speciesOption ? species?.options?.choices.find((o) => o.key === c.speciesOption)?.name : undefined;
  const looks = [c.hair && `Saç: ${c.hair}`, c.eyes && `Göz: ${c.eyes}`, c.skin && `Ten: ${c.skin}`, c.height && `Boy: ${c.height}`, c.age && `Yaş: ${c.age}`].filter(Boolean).join(" · ");

  const data: CardData = {
    id: c.id,
    name: c.name,
    subtitle: [species?.name + (option ? ` (${option})` : ""), cls ? `${cls.name} ${c.level}` : `Seviye ${c.level}`, BACKGROUNDS[c.backgroundKey]?.name].filter(Boolean).join(" · "),
    portrait: { ...c, classKey: primary?.classKey },
    stats: [
      { label: "Zırh Sınıfı", value: String(sheet.armorClass) },
      { label: "Can Puanı", value: String(c.maxHp) },
      { label: "Hız", value: `${sheet.speed} ft` },
      { label: "İnisiyatif", value: formatModifier(sheet.initiative) },
      { label: "Yeterlilik", value: formatModifier(sheet.proficiencyBonus) },
    ],
    abilities: ABILITIES.map((a) => ({ short: ABILITY_INFO[a].short, score: sheet.scores[a], mod: formatModifier(sheet.mods[a]) })),
    notes: [
      { label: "Görünüş", text: [c.appearance, looks, c.distinguishingMarks].filter(Boolean).join(". ") },
      { label: "Kişilik", text: c.personalityTraits ?? "" },
      { label: "İdeal ve bağlılık", text: [c.ideals, c.bonds].filter(Boolean).join(" · ") },
    ].filter((n) => n.text.trim()),
  };
  return <CharacterCard data={data} />;
}
