import Link from "next/link";
import { BookOpen } from "lucide-react";
import { ButtonLink, EmptyState, PageHeader, Panel, cx } from "@/components/ui";
import { JournalBoard } from "@/components/journal/JournalBoard";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { JOURNAL_CATEGORIES, JOURNAL_CATEGORY_LABELS, type JournalCategory } from "@/lib/journal";

export const metadata = { title: "Macera Günlüğü" };

export default async function JournalPage({ searchParams }: { searchParams: Promise<{ character?: string; q?: string; category?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const characters = await db.character.findMany({ where: { ownerId: user.id }, select: { id: true, name: true, level: true }, orderBy: { updatedAt: "desc" } });

  if (characters.length === 0) {
    return (
      <>
        <PageHeader eyebrow="Journal" title="Macera Günlüğü" subtitle="Karakterinin yaşadıklarını kendi ağzından kaydeden kişisel kronik." />
        <EmptyState icon={<BookOpen />} title="Günlük tutacak bir kahraman yok" action={<ButtonLink href="/characters/new">Karakter Yarat</ButtonLink>}>
          Günlük, karakterine bağlıdır. Önce bir karakter yarat.
        </EmptyState>
      </>
    );
  }

  const current = characters.find((c) => c.id === sp.character) ?? characters[0];
  const q = sp.q?.trim().slice(0, 80) || undefined;
  const category = JOURNAL_CATEGORIES.includes(sp.category as JournalCategory) ? (sp.category as JournalCategory) : undefined;
  const entries = await db.journalEntry.findMany({
    where: {
      characterId: current.id,
      ...(category ? { category } : {}),
      ...(q ? { OR: [{ title: { contains: q } }, { content: { contains: q } }, { locationName: { contains: q } }] } : {}),
    },
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    include: { gameSession: { select: { id: true, title: true } } },
  });

  return (
    <>
      <PageHeader eyebrow="Journal" title="Macera Günlüğü" subtitle="Önemli anlar DM tarafından karakterinin ağzından otomatik yazılır; kendi notlarını da ekleyebilirsin. AI'ın gizli hafızası burada görünmez." />

      {characters.length > 1 && (
        <nav aria-label="Karakter" className="mb-4 flex flex-wrap gap-2">
          {characters.map((c) => (
            <Link key={c.id} href={`/journal?character=${c.id}`} className={cx("rounded-full border px-3 py-1 text-sm", c.id === current.id ? "border-gold-dim bg-gold/10 text-gold-bright" : "border-line text-text-muted hover:border-gold-dim")} aria-current={c.id === current.id ? "page" : undefined}>
              {c.name} <span className="text-text-faint">Sv. {c.level}</span>
            </Link>
          ))}
        </nav>
      )}

      <Panel className="mb-4 p-4">
        <form className="flex flex-col gap-2 sm:flex-row" action="/journal">
          <input type="hidden" name="character" value={current.id} />
          <label className="sr-only" htmlFor="jq">Günlükte ara</label>
          <input id="jq" name="q" defaultValue={q} placeholder="Günlükte ara…" className="flex-1 rounded-lg border border-line bg-night/60 px-3 py-2 text-sm text-text placeholder:text-text-faint focus:border-gold-dim focus:outline-none" />
          <label className="sr-only" htmlFor="jc">Kategori</label>
          <select id="jc" name="category" defaultValue={category ?? ""} className="rounded-lg border border-line bg-night/60 px-3 py-2 text-sm text-text focus:border-gold-dim focus:outline-none">
            <option value="">Tüm kategoriler</option>
            {JOURNAL_CATEGORIES.map((k) => <option key={k} value={k}>{JOURNAL_CATEGORY_LABELS[k]}</option>)}
          </select>
          <button className="rounded-lg border border-line-strong bg-surface-2 px-4 py-2 text-sm text-text hover:border-gold-dim">Filtrele</button>
        </form>
      </Panel>

      <JournalBoard
        characterId={current.id}
        characterName={current.name}
        filtered={!!(q || category)}
        entries={entries.map((e) => ({
          id: e.id, kind: e.kind, category: e.category, title: e.title, content: e.content, isPinned: e.isPinned,
          locationName: e.locationName, inGameDate: e.inGameDate, createdAt: e.createdAt.toISOString(),
          session: e.gameSession ? { id: e.gameSession.id, title: e.gameSession.title } : null,
        }))}
      />
    </>
  );
}
