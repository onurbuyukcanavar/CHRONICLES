import { PageHeader } from "@/components/ui";
import { BestiaryBrowser } from "@/components/codex/BestiaryBrowser";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { monsterCatalog } from "@/server/codex/monsters";
import { favoriteRefs } from "@/server/codex/service";

export const metadata = { title: "Bestiary" };

export default async function BestiaryPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const { q = "" } = await searchParams;
  const [monsters, favorites, characters] = await Promise.all([
    monsterCatalog(user.id),
    favoriteRefs(user.id, "monster"),
    db.character.findMany({ where: { ownerId: user.id }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <>
      <PageHeader eyebrow="Bestiary" title="Bestiary" subtitle="SRD 5.2 canavarları ve kendi yaratıkların. Kahramanların canavarları maceralarda tanıdıkça bilgi açılır: Bilinmiyor → Duyulmuş → Kısmen biliniyor → Keşfedilmiş." />
      <BestiaryBrowser monsters={monsters} favorites={favorites} characters={characters} initialQ={q} />
    </>
  );
}
