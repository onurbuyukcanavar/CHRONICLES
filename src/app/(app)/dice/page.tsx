import { PageHeader } from "@/components/ui";
import { DiceTray } from "@/components/DiceTray";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";

export const metadata = { title: "Zar Masası" };

export default async function DicePage() {
  const user = await requireUser();
  const [characters, history] = await Promise.all([
    db.character.findMany({ where: { ownerId: user.id }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.diceRoll.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 25 }),
  ]);
  return (
    <>
      <PageHeader eyebrow="Dice Tray" title="Zar Masası" subtitle="Bütün atışlar sunucuda kriptografik rastgelelikle yapılır ve kayda geçer. d4'ten d100'e, avantajdan gizli DM atışına kadar." />
      <DiceTray characters={characters} history={history} />
    </>
  );
}
