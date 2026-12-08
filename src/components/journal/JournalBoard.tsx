"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Feather, MapPin, Pencil, Pin, PinOff, Plus, Trash2 } from "lucide-react";
import { Badge, Button, EmptyState, Field, Input, Panel, Select, Textarea, cx } from "@/components/ui";
import { JOURNAL_CATEGORIES, JOURNAL_CATEGORY_LABELS, type JournalCategory } from "@/lib/journal";
import { Narration } from "@/components/adventure/Narration";

export interface JournalItem {
  id: string;
  kind: string;
  category: string | null;
  title: string;
  content: string;
  isPinned: boolean;
  locationName: string | null;
  inGameDate: string | null;
  createdAt: string;
  session: { id: string; title: string } | null;
}

const TIME: Record<string, string> = { dawn: "Şafak", morning: "Sabah", noon: "Öğle", afternoon: "İkindi", dusk: "Alacakaranlık", night: "Gece", midnight: "Gece yarısı" };

export function JournalBoard({ characterId, characterName, entries, filtered }: { characterId: string; characterName: string; entries: JournalItem[]; filtered: boolean }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function call(url: string, method: string, body?: unknown) {
    setError(null);
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "İşlem başarısız");
      return false;
    }
    router.refresh();
    return true;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {!adding && <Button onClick={() => setAdding(true)}><Plus size={16} /> Not Ekle</Button>}
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {adding && (
        <EntryForm
          submitLabel="Kaydet"
          onCancel={() => setAdding(false)}
          onSubmit={async (v) => {
            if (await call("/api/journal", "POST", { characterId, ...v })) setAdding(false);
          }}
        />
      )}

      {entries.length === 0 ? (
        <EmptyState icon={<Feather />} title={filtered ? "Eşleşen kayıt yok" : "Günlük henüz boş"}>
          {filtered ? "Aramayı veya kategoriyi değiştir." : `${characterName} maceraya çıktıkça önemli anlar burada birikecek. Kendi notlarını da ekleyebilirsin.`}
        </EmptyState>
      ) : (
        <ol className="relative space-y-4 border-l border-line pl-5">
          {entries.map((e) => (
            <li key={e.id} className="relative">
              <span aria-hidden className={cx("absolute -left-[27px] top-5 h-3 w-3 rounded-full border", e.isPinned ? "border-gold bg-gold" : "border-gold-dim bg-night")} />
              {editing === e.id ? (
                <EntryForm
                  initial={{ title: e.title, content: e.content, category: (e.category ?? undefined) as JournalCategory | undefined }}
                  submitLabel="Güncelle"
                  hideCategory
                  onCancel={() => setEditing(null)}
                  onSubmit={async (v) => {
                    if (await call(`/api/journal/${e.id}`, "PATCH", { title: v.title, content: v.content })) setEditing(null);
                  }}
                />
              ) : (
                <Panel className={cx("p-4", e.isPinned && "border-gold-dim")}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-display break-words text-lg text-parchment">{e.title}</h2>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-faint">
                        <time dateTime={e.createdAt}>{new Date(e.createdAt).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" })}</time>
                        {e.locationName && <span className="inline-flex items-center gap-1"><MapPin size={11} /> {e.locationName}</span>}
                        {e.inGameDate && <span>{TIME[e.inGameDate] ?? e.inGameDate}</span>}
                        {e.session && <Link href={`/adventure/${e.session.id}`} className="text-gold-dim hover:text-gold">{e.session.title}</Link>}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {e.category && <Badge>{JOURNAL_CATEGORY_LABELS[e.category as JournalCategory] ?? e.category}</Badge>}
                      <Badge tone={e.kind === "auto" ? "arcane" : "default"}>{e.kind === "auto" ? "Otomatik" : "Not"}</Badge>
                      <Button variant="ghost" className="px-2" onClick={() => call(`/api/journal/${e.id}`, "PATCH", { isPinned: !e.isPinned })} aria-label={e.isPinned ? "İşareti kaldır" : "İşaretle"}>
                        {e.isPinned ? <PinOff size={15} /> : <Pin size={15} />}
                      </Button>
                      <Button variant="ghost" className="px-2" onClick={() => setEditing(e.id)} aria-label="Düzenle"><Pencil size={15} /></Button>
                      <Button
                        variant="ghost"
                        className="px-2"
                        aria-label="Sil"
                        onClick={() => {
                          if (confirm(`"${e.title}" kalıcı olarak silinsin mi?`)) void call(`/api/journal/${e.id}`, "DELETE");
                        }}
                      >
                        <Trash2 size={15} />
                      </Button>
                    </div>
                  </div>
                  <div className="mt-3 [&_.font-prose]:text-base"><Narration text={e.content} /></div>
                </Panel>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function EntryForm({ initial, submitLabel, hideCategory, onSubmit, onCancel }: {
  initial?: { title: string; content: string; category?: JournalCategory };
  submitLabel: string;
  hideCategory?: boolean;
  onSubmit: (v: { title: string; content: string; category?: JournalCategory }) => Promise<void>;
  onCancel: () => void;
}) {
  const [v, setV] = useState({ title: initial?.title ?? "", content: initial?.content ?? "", category: initial?.category ?? ("" as JournalCategory | "") });
  const [busy, setBusy] = useState(false);
  return (
    <Panel className="p-4">
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await onSubmit({ title: v.title, content: v.content, ...(v.category ? { category: v.category } : {}) });
          setBusy(false);
        }}
      >
        <div className={cx("grid gap-3", !hideCategory && "sm:grid-cols-[1fr_200px]")}>
          <Field label="Başlık"><Input value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} maxLength={100} required /></Field>
          {!hideCategory && (
            <Field label="Kategori">
              <Select value={v.category} onChange={(e) => setV({ ...v, category: e.target.value as JournalCategory | "" })}>
                <option value="">—</option>
                {JOURNAL_CATEGORIES.map((k) => <option key={k} value={k}>{JOURNAL_CATEGORY_LABELS[k]}</option>)}
              </Select>
            </Field>
          )}
        </div>
        <Field label="Kayıt"><Textarea rows={5} value={v.content} onChange={(e) => setV({ ...v, content: e.target.value })} maxLength={5000} required /></Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onCancel}>Vazgeç</Button>
          <Button type="submit" disabled={busy || !v.title.trim() || !v.content.trim()}>{busy ? "Kaydediliyor…" : submitLabel}</Button>
        </div>
      </form>
    </Panel>
  );
}
