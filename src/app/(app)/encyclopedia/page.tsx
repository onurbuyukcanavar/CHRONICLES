import { PageHeader } from "@/components/ui";
import { EncyclopediaBrowser } from "@/components/codex/EncyclopediaBrowser";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { favoriteRefs, listEntries } from "@/server/codex/service";

export const metadata = { title: "Dünya Ansiklopedisi" };

export default async function EncyclopediaPage() {
  const user = await requireUser();
  const [entries, worlds, favorites, characters] = await Promise.all([
    listEntries(user.id),
    db.world.findMany({ where: { ownerId: user.id }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    favoriteRefs(user.id, "entry"),
    db.character.findMany({ where: { ownerId: user.id }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <>
      <PageHeader eyebrow="World Encyclopedia" title="Dünya Ansiklopedisi" subtitle="Bölgeler, şehirler, krallıklar, halklar, dinler, örgütler, tarih ve efsaneler. Kahramanlar bilgiyi maceralarda adım adım keşfeder." />
      <EncyclopediaBrowser entries={entries} worlds={worlds} favorites={favorites} characters={characters} />
    </>
  );
}
