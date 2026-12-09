import Link from "next/link";
import { Globe2, MapPin, Swords } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui";
import { NewWorldActions } from "@/components/world/NewWorldActions";
import { WORLD_TEMPLATES } from "@/content/worlds";
import { requireUser } from "@/server/auth";
import { listWorlds } from "@/server/world/service";

export const metadata = { title: "Dünya Kütüphanesi" };

export default async function WorldsPage() {
  const user = await requireUser();
  const worlds = await listWorlds(user.id);
  const templates = Object.values(WORLD_TEMPLATES).map((t) => ({ key: t.key, name: t.name, summary: t.summary, locations: t.locations.length }));

  return (
    <>
      <PageHeader
        eyebrow="World Library"
        title="Dünya Kütüphanesi"
        subtitle="Kendi fantastik evrenini kur: mekânlar, yollar, gizli yerler ve canlı bir harita. Dünyalarını Serbest Macera'da kullanabilirsin."
        actions={<NewWorldActions templates={templates} />}
      />
      {worlds.length === 0 ? (
        <EmptyState icon={<Globe2 size={40} strokeWidth={1.2} />} title="Henüz bir dünyan yok">
          Boş bir dünyayla başla ya da hazır bir bölgeyi kopyalayıp üzerinde değişiklik yap.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {worlds.map((w, i) => (
            <li key={w.id} className="animate-rise" style={{ animationDelay: `${i * 40}ms` }}>
              <Link href={`/worlds/${w.id}`} className="panel panel-ornate group block h-full p-5 transition-colors hover:border-gold-dim">
                <p className="font-display text-lg text-parchment group-hover:text-gold-bright">{w.name}</p>
                {w.summary && <p className="mt-1 line-clamp-2 text-sm text-text-muted">{w.summary}</p>}
                <p className="mt-3 flex gap-4 text-xs text-text-faint">
                  <span className="inline-flex items-center gap-1"><MapPin size={12} />{w._count.locations} mekân</span>
                  <span className="inline-flex items-center gap-1"><Swords size={12} />{w._count.gameSessions} macera</span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
