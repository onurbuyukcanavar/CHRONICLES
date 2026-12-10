import Link from "next/link";
import { Plus, Users } from "lucide-react";
import { ButtonLink, EmptyState, Meter, PageHeader } from "@/components/ui";
import { CharacterSketch } from "@/components/sketch/CharacterSketch";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { CLASSES } from "@/content/srd/classes";
import { SPECIES } from "@/content/srd/species";
import { BACKGROUNDS } from "@/content/srd/backgrounds";

export const metadata = { title: "Karakterler" };

export default async function CharactersPage() {
  const user = await requireUser();
  const characters = await db.character.findMany({
    where: { ownerId: user.id },
    include: { classes: true },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <>
      <PageHeader
        eyebrow="Character Library"
        title="Karakter Kütüphanesi"
        subtitle="Kahramanların burada bekler. Her biri farklı maceralarda, farklı dünyalarda kullanılabilir."
        actions={<ButtonLink href="/characters/new"><Plus size={16} />Yeni Karakter</ButtonLink>}
      />
      {characters.length === 0 ? (
        <EmptyState icon={<Users size={40} strokeWidth={1.2} />} title="Henüz bir kahramanın yok" action={<ButtonLink href="/characters/new">İlk Karakterini Yarat</ButtonLink>}>
          Bir tür, sınıf ve geçmiş seç; gerisini kurallar motoru hesaplasın.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {characters.map((c, i) => {
            const cls = CLASSES[c.classes[0]?.classKey ?? ""];
            return (
              <li key={c.id} className="animate-rise" style={{ animationDelay: `${i * 40}ms` }}>
                <Link href={`/characters/${c.id}`} className="panel panel-ornate group block p-5 transition-colors hover:border-gold-dim">
                  <div className="flex items-start gap-4">
                    <div className="w-14 shrink-0 overflow-hidden rounded-lg border border-gold-dim/50">
                      <CharacterSketch character={{ ...c, classKey: c.classes[0]?.classKey }} className="block h-auto w-full" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display truncate text-lg text-parchment group-hover:text-gold-bright">{c.name}</p>
                      <p className="text-sm text-text-muted">{SPECIES[c.speciesKey]?.name} {cls?.name} · Sv. {c.level}</p>
                      <p className="text-xs text-text-faint">{BACKGROUNDS[c.backgroundKey]?.name}</p>
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="mb-1 flex justify-between text-xs text-text-muted"><span>Can Puanı</span><span>{c.currentHp}/{c.maxHp}</span></div>
                    <Meter value={c.currentHp} max={c.maxHp} />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
