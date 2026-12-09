import Link from "next/link";
import { BookOpen, Network, Radio, ScrollText, UserRound } from "lucide-react";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { NewCampaign } from "@/components/studio/NewCampaign";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { listCampaigns } from "@/server/studio/service";

export const metadata = { title: "Dungeon Master Stüdyosu" };

export default async function StudioPage() {
  const user = await requireUser();
  const [campaigns, worlds, live] = await Promise.all([
    listCampaigns(user.id),
    db.world.findMany({ where: { ownerId: user.id }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.gameSession.findMany({
      where: { status: "active", campaign: { ownerId: user.id } },
      orderBy: { lastPlayedAt: "desc" },
      take: 6,
      select: { id: true, title: true, mode: true, campaign: { select: { name: true } }, character: { select: { name: true } } },
    }),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Dungeon Master Studio"
        title="DM Stüdyosu"
        subtitle="Kendi maceranı kur: sahneler ve koşullu geçişler, NPC'ler, görev zincirleri, karşılaşmalar. Yayınladığın kampanya AI'sız hazır macera olarak ya da AI DM'in hikâye iskeleti olarak oynanır; oyun sürerken Canlı DM panelinden yönetilir."
      />
      <div className="mb-6"><NewCampaign worlds={worlds} /></div>

      {live.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-2 flex items-center gap-2 font-display text-lg text-parchment"><Radio size={16} className="text-bordo" /> Süren oturumlar</h2>
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {live.map((s) => (
              <li key={s.id}>
                <Link href={`/studio/live/${s.id}`} className="panel block p-3 hover:border-gold-dim">
                  <p className="text-parchment">{s.title}</p>
                  <p className="text-xs text-text-faint">{s.campaign?.name} · {s.character?.name} · {s.mode === "gamebook" ? "Hazır macera" : "AI DM"}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {campaigns.length === 0 ? (
        <EmptyState icon={<BookOpen size={40} strokeWidth={1.2} />} title="Henüz bir kampanyan yok">
          Yeni bir kampanya oluştur; başlangıç sahnesi ve bir son sahnesiyle oynanabilir bir iskelet hazır gelir.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {campaigns.map((c, i) => (
            <li key={c.id} className="animate-rise" style={{ animationDelay: `${i * 40}ms` }}>
              <Link href={`/studio/${c.id}`} className="panel panel-ornate group block h-full p-5 transition-colors hover:border-gold-dim">
                <div className="flex items-start gap-2">
                  <p className="font-display text-lg text-parchment group-hover:text-gold-bright">{c.name}</p>
                  <Badge tone={c.status === "published" ? "emerald" : "default"} className="ml-auto">{c.status === "published" ? "Yayında" : "Taslak"}</Badge>
                </div>
                {c.summary && <p className="mt-1 line-clamp-2 text-sm text-text-muted">{c.summary}</p>}
                <p className="mt-3 flex flex-wrap gap-4 text-xs text-text-faint">
                  <span className="inline-flex items-center gap-1"><Network size={12} />{c._count.scenes} sahne</span>
                  <span className="inline-flex items-center gap-1"><UserRound size={12} />{c._count.npcs} NPC</span>
                  <span className="inline-flex items-center gap-1"><ScrollText size={12} />{c._count.quests} görev</span>
                  {c.world && <span>{c.world.name}</span>}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
