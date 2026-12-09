import Link from "next/link";
import { AlertOctagon, AlertTriangle, CheckCircle2, ClipboardCheck, Hammer, Sparkles } from "lucide-react";
import { Badge, ButtonLink, EmptyState, PageHeader, Panel, PanelTitle } from "@/components/ui";
import { IdeaLab } from "@/components/studio/WorkshopHome";
import { resolveAi } from "@/ai/registry";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { campaignReport } from "@/server/studio/compile";

export const metadata = { title: "Macera Atölyesi" };

export default async function WorkshopPage() {
  const user = await requireUser();
  const [campaigns, ai, pending] = await Promise.all([
    db.campaign.findMany({ where: { ownerId: user.id }, orderBy: { updatedAt: "desc" }, select: { id: true, name: true, genre: true, recommendedLevel: true, status: true } }),
    resolveAi(user.id),
    db.workshopDraft.groupBy({ by: ["campaignId"], where: { ownerId: user.id, status: "pending" }, _count: true }),
  ]);
  const pendingBy = new Map(pending.map((p) => [p.campaignId, p._count]));
  // Rapor tamamen kural motorunda hesaplanır (AI çağrısı yok).
  const reports = await Promise.all(campaigns.map((c) => campaignReport(c.id)));

  return (
    <>
      <PageHeader eyebrow="Adventure Workshop" title="Macera Atölyesi" subtitle="Maceranı tasarla, AI'dan öneri al, dallanan yolları kur ve doğrulama raporuyla test et. AI önerileri sen kabul etmeden hiçbir yere eklenmez." />
      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Panel className="p-5">
          <PanelTitle icon={<ClipboardCheck size={16} />} action={<ButtonLink href="/studio" variant="ghost" className="h-8 text-xs">DM Stüdyosu</ButtonLink>}>Maceralarının durumu</PanelTitle>
          {campaigns.length === 0 ? (
            <EmptyState icon={<Hammer size={32} />} title="Henüz macera yok" action={<ButtonLink href="/studio">Stüdyoda oluştur</ButtonLink>}>Sağdaki fikir laboratuvarından AI ile başlayabilir ya da Stüdyo'da sıfırdan kurabilirsin.</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {campaigns.map((c, i) => {
                const r = reports[i];
                const n = pendingBy.get(c.id) ?? 0;
                return (
                  <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <Link href={`/studio/${c.id}?tab=report`} className="font-display text-lg text-parchment hover:text-gold">{c.name}</Link>
                      <p className="text-xs text-text-faint">{c.genre || "Tür belirtilmemiş"} · {c.recommendedLevel}. seviye · {r ? `${r.stats.scenes} sahne, ${r.stats.reachableEndings}/${r.stats.endings} son, ${r.stats.quests} görev` : "—"}</p>
                    </div>
                    {r && (r.playable ? <span className="flex items-center gap-1 text-xs text-emerald"><CheckCircle2 size={14} /> Oynanabilir</span> : <span className="flex items-center gap-1 text-xs text-danger"><AlertOctagon size={14} /> {r.counts.error} hata</span>)}
                    {r && r.counts.warning > 0 && <span className="flex items-center gap-1 text-xs text-ember"><AlertTriangle size={14} /> {r.counts.warning} uyarı</span>}
                    {c.status === "published" && <Badge tone="emerald">Yayında</Badge>}
                    {n > 0 && <Link href={`/studio/${c.id}?tab=workshop`}><Badge tone="arcane">{n} öneri bekliyor</Badge></Link>}
                    <div className="flex gap-1.5">
                      <ButtonLink href={`/studio/${c.id}?tab=workshop`} variant="ghost" className="h-8 text-xs"><Sparkles size={12} /> Atölye</ButtonLink>
                      {r?.playable && <ButtonLink href={`/adventure?campaign=${c.id}`} variant="secondary" className="h-8 text-xs">Oyna</ButtonLink>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <Panel className="p-5">
          <PanelTitle icon={<Sparkles size={16} />}>Fikir laboratuvarı</PanelTitle>
          <p className="mb-3 text-sm text-text-muted">AI'dan üç macera fikri iste; birini seçip düzenle ve tek tıkla taslak kampanya olarak kur. Ardından Stüdyo'nun Atölye sekmesinde hikâye, NPC, görev, karşılaşma, dallanan yol ve son önerileri al.</p>
          <IdeaLab aiReady={!!ai} />
        </Panel>
      </div>
    </>
  );
}
