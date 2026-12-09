import Link from "next/link";
import { BookOpen, Sparkles, Swords } from "lucide-react";
import { Badge, ButtonLink, EmptyState, Panel, PanelTitle, PageHeader } from "@/components/ui";
import { NewAdventureForm } from "@/components/adventure/NewAdventureForm";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { aiStatus } from "@/ai/registry";
import { CLASSES } from "@/content/srd/classes";
import { TONES } from "@/server/dm/prompt";
import { ADVENTURE_MODULES } from "@/content/adventures";

export const metadata = { title: "Solo Macera" };

const TONE_SHORT: Record<string, string> = { heroic: "Kahramanca", dark: "Karanlık", mystery: "Gizem", horror: "Gotik korku", lighthearted: "Hafif" };

export default async function AdventurePage({ searchParams }: { searchParams: Promise<{ campaign?: string }> }) {
  const user = await requireUser();
  const { campaign: requested } = await searchParams;
  const [ai, characters, sessions, worlds, campaigns] = await Promise.all([
    aiStatus(user.id),
    db.character.findMany({ where: { ownerId: user.id }, include: { classes: true }, orderBy: { updatedAt: "desc" } }),
    db.gameSession.findMany({
      where: { ownerId: user.id, mode: { in: ["solo", "gamebook"] } },
      orderBy: { lastPlayedAt: "desc" },
      select: { id: true, mode: true, title: true, status: true, tone: true, lastPlayedAt: true, pendingRoll: true, character: { select: { name: true, level: true } }, _count: { select: { dmMessages: true, events: true } } },
    }),
    db.world.findMany({ where: { ownerId: user.id }, orderBy: { updatedAt: "desc" }, select: { id: true, name: true } }),
    // Yayınlanmış kampanyalar + Stüdyo'dan "Oyna / test et" ile gelinen taslak
    db.campaign.findMany({
      where: { ownerId: user.id, OR: [{ status: "published" }, ...(requested ? [{ id: requested }] : [])] },
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, summary: true, playerIntro: true, recommendedLevel: true, status: true, _count: { select: { scenes: true } } },
    }),
  ]);
  const aiReady = ai.configured && ai.supported;
  const living = characters.filter((c) => c.deathSaveFailures < 3);

  return (
    <>
      <PageHeader eyebrow="Solo Adventurer" title="Solo Macera" subtitle="Hazır maceraları AI olmadan oyna ya da bir AI Dungeon Master ile serbest maceraya çık. Zarları, hasarı ve ödülleri her zaman oyun motoru belirler." />

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Panel ornate className="p-5">
          <PanelTitle icon={<Swords size={14} />}>Maceraların</PanelTitle>
          {sessions.length === 0 ? (
            <EmptyState icon={<BookOpen />} title="Henüz bir macera yok">İlk maceranı sağdaki formdan başlat.</EmptyState>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {sessions.map((s) => (
                <li key={s.id}>
                  <Link href={`/adventure/${s.id}`} className="block h-full rounded-lg border border-line bg-night/40 p-4 transition-colors hover:border-gold-dim">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display text-parchment">{s.title}</p>
                      {s.status === "completed" ? <Badge>Tamamlandı</Badge> : s.pendingRoll ? <Badge tone="ember">Zar bekliyor</Badge> : <Badge tone="emerald">Sürüyor</Badge>}
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-text-muted">{s.mode === "gamebook" ? <Badge><BookOpen size={10} /> Hazır</Badge> : <Badge tone="arcane"><Sparkles size={10} /> AI DM</Badge>}{s.character?.name ?? "Karakter silinmiş"}{s.character ? ` · Sv. ${s.character.level}` : ""}{s.mode === "solo" ? ` · ${TONE_SHORT[s.tone ?? ""] ?? "—"}` : ""}</p>
                    <p className="mt-2 text-[11px] text-text-faint">Son oynanış: {s.lastPlayedAt.toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" })} · {s._count.dmMessages + s._count.events} kayıt</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel className="p-5">
          <PanelTitle>Yeni Macera</PanelTitle>
          {living.length === 0 ? (
            <div className="py-4 text-sm text-text-muted">
              Maceraya çıkmak için önce bir karakter yarat.
              <ButtonLink href="/characters/new" className="mt-4 w-full">Karakter Yarat</ButtonLink>
            </div>
          ) : (
            <NewAdventureForm
              aiReady={aiReady}
              worlds={worlds}
              campaigns={campaigns.map((c) => ({ id: c.id, name: c.name, summary: c.playerIntro || c.summary || "", levels: `${c.recommendedLevel}+`, scenes: c._count.scenes, draft: c.status !== "published" }))}
              initialCampaign={requested && campaigns.some((c) => c.id === requested) ? requested : undefined}
              aiLabel={ai.configured ? ai.providerLabel : null}
              modules={ADVENTURE_MODULES.map((m) => ({ key: m.key, title: m.title, summary: m.summary, levels: `${m.levelRange[0]}–${m.levelRange[1]}`, minutes: m.estimatedMinutes }))}
              characters={living.map((c) => ({ id: c.id, label: `${c.name} — Sv. ${c.level} ${CLASSES[c.classes[0]?.classKey ?? ""]?.name ?? ""}` }))}
              tones={Object.entries(TONES).map(([value, label]) => ({ value, label }))}
            />
          )}
        </Panel>
      </div>
    </>
  );
}
