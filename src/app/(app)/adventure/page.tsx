import Link from "next/link";
import { BookOpen, KeyRound, Swords } from "lucide-react";
import { Badge, ButtonLink, EmptyState, Panel, PanelTitle, PageHeader } from "@/components/ui";
import { NewAdventureForm } from "@/components/adventure/NewAdventureForm";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { aiStatus } from "@/ai/registry";
import { CLASSES } from "@/content/srd/classes";
import { TONES } from "@/server/dm/prompt";

export const metadata = { title: "Solo Macera" };

const TONE_SHORT: Record<string, string> = { heroic: "Kahramanca", dark: "Karanlık", mystery: "Gizem", horror: "Gotik korku", lighthearted: "Hafif" };

export default async function AdventurePage() {
  const user = await requireUser();
  const [ai, characters, sessions] = await Promise.all([
    aiStatus(user.id),
    db.character.findMany({ where: { ownerId: user.id }, include: { classes: true }, orderBy: { updatedAt: "desc" } }),
    db.gameSession.findMany({
      where: { ownerId: user.id, mode: "solo" },
      orderBy: { lastPlayedAt: "desc" },
      select: { id: true, title: true, status: true, tone: true, lastPlayedAt: true, pendingRoll: true, character: { select: { name: true, level: true } }, _count: { select: { dmMessages: true } } },
    }),
  ]);
  const aiReady = ai.configured && ai.supported;
  const living = characters.filter((c) => c.deathSaveFailures < 3);

  return (
    <>
      <PageHeader eyebrow="Solo Adventurer" title="Solo Macera" subtitle="Yapay zekâ Dungeon Master anlatır; zarları, hasarı ve ödülleri oyun motoru belirler." />

      {!aiReady && (
        <Panel className="mb-6 flex flex-col gap-3 border-ember/40 p-5 sm:flex-row sm:items-center">
          <KeyRound className="shrink-0 text-ember" />
          <div className="flex-1 text-sm text-text-muted">
            {ai.configured
              ? <>Seçili sağlayıcı ({ai.providerLabel}) için AI DM bağdaştırıcısı henüz yok. Solo Macera şimdilik <strong className="text-parchment">Anthropic Claude</strong> ile çalışır.</>
              : <>AI DM için bir API anahtarı gerekli. Anahtar sunucuda şifreli saklanır ve tarayıcıya hiç gönderilmez. Karakterler, zarlar ve kurallar AI olmadan da çalışır.</>}
          </div>
          <ButtonLink href="/settings" variant="secondary">Ayarlar</ButtonLink>
        </Panel>
      )}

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
                    <p className="mt-1 text-xs text-text-muted">{s.character?.name ?? "Karakter silinmiş"}{s.character ? ` · Sv. ${s.character.level}` : ""} · {TONE_SHORT[s.tone ?? ""] ?? "—"}</p>
                    <p className="mt-2 text-[11px] text-text-faint">Son oynanış: {s.lastPlayedAt.toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" })} · {s._count.dmMessages} kayıt</p>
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
              disabled={!aiReady}
              characters={living.map((c) => ({ id: c.id, label: `${c.name} — Sv. ${c.level} ${CLASSES[c.classes[0]?.classKey ?? ""]?.name ?? ""}` }))}
              tones={Object.entries(TONES).map(([value, label]) => ({ value, label }))}
            />
          )}
        </Panel>
      </div>
    </>
  );
}
