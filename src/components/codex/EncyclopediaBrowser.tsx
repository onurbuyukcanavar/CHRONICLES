"use client";
// Dünya Ansiklopedisi: DM tüm kayıtları (sırlar dâhil) görür ve düzenler; kahraman görünümü yalnızca
// maceralarda öğrenilen düzeyi gösterir (Duyulmuş: özet, Kısmen: içerik, Keşfedilmiş: derin bilgi). Sırlar oyuncuya gitmez.
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, EyeOff, Lock, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { Badge, Button, EmptyState, Field, Input, Select, Textarea, cx } from "@/components/ui";
import { CODEX_LEVEL_LABELS, ENCYCLOPEDIA_CATEGORIES, type EncyclopediaCategory, type PlayerEntryView } from "@/engine/codex";
import { api, ErrorBox, StudioApiError } from "@/components/studio/shared";
import { FavoriteStar } from "./FavoriteStar";

export interface DmEntry {
  id: string;
  worldId: string | null;
  world: { name: string } | null;
  category: string;
  title: string;
  summary: string | null;
  content: string | null;
  deepContent: string | null;
  secretContent: string | null;
  tags: unknown;
}
type Err = { message: string; details: string[] } | null;
const toErr = (e: unknown): Err => ({ message: (e as Error).message, details: e instanceof StudioApiError ? e.details : [] });
const CATS = Object.entries(ENCYCLOPEDIA_CATEGORIES) as [EncyclopediaCategory, string][];
const catLabel = (c: string) => ENCYCLOPEDIA_CATEGORIES[c as EncyclopediaCategory] ?? c;
const tagsOf = (t: unknown) => (Array.isArray(t) ? (t as string[]) : []);

export function EncyclopediaBrowser({ entries, worlds, favorites, characters }: { entries: DmEntry[]; worlds: { id: string; name: string }[]; favorites: string[]; characters: { id: string; name: string }[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [world, setWorld] = useState("");
  const [favOnly, setFavOnly] = useState(false);
  const [mode, setMode] = useState("dm");
  const [editing, setEditing] = useState<DmEntry | "new" | null>(null);
  const [error, setError] = useState<Err>(null);
  const fav = useMemo(() => new Set(favorites), [favorites]);
  const needle = q.trim().toLocaleLowerCase("tr");
  const match = (e: { id: string; title: string; category: string; summary: string | null; worldName?: string | null; worldId?: string | null; tags?: unknown }) =>
    (!needle || e.title.toLocaleLowerCase("tr").includes(needle) || !!e.summary?.toLocaleLowerCase("tr").includes(needle) || tagsOf(e.tags).some((t) => t.toLocaleLowerCase("tr").includes(needle))) &&
    (!cat || e.category === cat) &&
    (!world || (world === "general" ? !e.worldId && !e.worldName : e.worldId === world || e.worldName === worlds.find((w) => w.id === world)?.name)) &&
    (!favOnly || fav.has(e.id));

  async function remove(e: DmEntry) {
    if (!confirm(`"${e.title}" silinsin mi? Kahramanların bu kayda dair bilgisi de silinir.`)) return;
    try {
      await api(`/api/codex/entries/${e.id}`, "DELETE");
      router.refresh();
    } catch (err) {
      setError(toErr(err));
    }
  }

  const list = entries.filter((e) => match({ ...e, worldName: e.world?.name }));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-2">
        <Input className="min-w-48 flex-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ansiklopedide ara (başlık, özet, etiket)…" aria-label="Ara" />
        <Select className="w-48" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Kategori"><option value="">Tüm kategoriler</option>{CATS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Select className="w-48" value={world} onChange={(e) => setWorld(e.target.value)} aria-label="Dünya"><option value="">Tüm dünyalar</option><option value="general">Genel (dünyasız)</option>{worlds.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select>
        <label className="flex h-10 items-center gap-1.5 text-sm text-text-muted"><input type="checkbox" checked={favOnly} onChange={(e) => setFavOnly(e.target.checked)} /> Favoriler</label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select className="w-64" value={mode} onChange={(e) => { setMode(e.target.value); setEditing(null); }} aria-label="Görünüm">
          <option value="dm">DM görünümü — her şey</option>
          {characters.map((c) => <option key={c.id} value={c.id}>{c.name} ne biliyor?</option>)}
        </Select>
        {mode === "dm" && <Button variant="secondary" onClick={() => setEditing("new")}><Plus size={14} /> Kayıt ekle</Button>}
      </div>
      <ErrorBox error={error} />
      {mode === "dm" && editing && <EntryEditor key={editing === "new" ? "new" : editing.id} entry={editing === "new" ? null : editing} worlds={worlds} defaultCategory={(cat || "region") as EncyclopediaCategory} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); router.refresh(); }} />}

      {mode === "dm" ? (
        !list.length ? <EmptyState icon={<BookOpen size={36} />} title={entries.length ? "Eşleşen kayıt yok" : "Ansiklopedi boş"}>{entries.length ? "Filtreleri değiştir." : "Bölgeler, şehirler, krallıklar, dinler, efsaneler… Dünyanın bilgisini burada topla; maceralarda kahramanlara açabilirsin."}</EmptyState> : (
          <ul className="grid gap-4 md:grid-cols-2">
            {list.map((e) => (
              <li key={e.id} className="panel space-y-2 p-4">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg text-parchment">{e.title}</p>
                    <p className="text-xs text-text-faint">{catLabel(e.category)} · {e.world?.name ?? "Genel"}</p>
                  </div>
                  <FavoriteStar kind="entry" refKey={e.id} initial={fav.has(e.id)} />
                  <button type="button" className="p-1 text-text-faint hover:text-parchment" onClick={() => { setEditing(e); window.scrollTo({ top: 0, behavior: "smooth" }); }} aria-label={`${e.title} düzenle`}><Pencil size={15} /></button>
                  <button type="button" className="p-1 text-text-faint hover:text-danger" onClick={() => remove(e)} aria-label={`${e.title} sil`}><Trash2 size={15} /></button>
                </div>
                {e.summary && <p className="text-sm text-text-muted">{e.summary}</p>}
                {e.content && <details className="text-sm"><summary className="cursor-pointer text-xs text-gold-dim">İçerik (Kısmen biliniyor)</summary><p className="mt-1 whitespace-pre-wrap text-text-muted">{e.content}</p></details>}
                {e.deepContent && <details className="text-sm"><summary className="cursor-pointer text-xs text-emerald">Derin bilgi (Keşfedilmiş)</summary><p className="mt-1 whitespace-pre-wrap text-text-muted">{e.deepContent}</p></details>}
                {e.secretContent && <details className="text-sm"><summary className="flex cursor-pointer items-center gap-1 text-xs text-danger"><Lock size={11} /> DM sırrı — oyuncuya asla gösterilmez</summary><p className="mt-1 whitespace-pre-wrap text-text-muted">{e.secretContent}</p></details>}
                {tagsOf(e.tags).length > 0 && <div className="flex flex-wrap gap-1">{tagsOf(e.tags).map((t) => <Badge key={t}>{t}</Badge>)}</div>}
              </li>
            ))}
          </ul>
        )
      ) : (
        <CharacterEntries key={mode} characterId={mode} match={match} fav={fav} />
      )}
    </div>
  );
}

type CharCodex = { character: { name: string }; entries: (PlayerEntryView & { world: string | null })[]; hidden: { entries: number } };

function CharacterEntries({ characterId, match, fav }: { characterId: string; match: (e: { id: string; title: string; category: string; summary: string | null; worldName?: string | null }) => boolean; fav: Set<string> }) {
  const [data, setData] = useState<CharCodex | null>(null);
  const [error, setError] = useState<Err>(null);
  useEffect(() => {
    let live = true;
    api<CharCodex>(`/api/codex/character/${characterId}`, "GET").then((d) => live && setData(d)).catch((e) => live && setError(toErr(e)));
    return () => { live = false; };
  }, [characterId]);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <p className="text-sm text-text-faint">Yükleniyor…</p>;
  const list = data.entries.filter((e) => match({ ...e, worldName: e.world }));
  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 text-sm text-text-muted"><EyeOff size={14} /> {data.character.name} {data.entries.length} kaydı biliyor; {data.hidden.entries} kayıt hâlâ bilinmiyor.</p>
      {!list.length ? <EmptyState icon={<BookOpen size={36} />} title="Henüz bilinen kayıt yok">NPC'lerden duydukça, keşfettikçe ve DM bilgi açtıkça ansiklopedi dolar.</EmptyState> : (
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((e) => (
            <li key={e.id} className="panel space-y-2 p-4">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg text-parchment">{e.title}</p>
                  <p className="text-xs text-text-faint">{catLabel(e.category)} · {e.world ?? "Genel"}</p>
                </div>
                <Badge tone={e.level === "discovered" ? "emerald" : e.level === "partial" ? "gold" : "default"}>{CODEX_LEVEL_LABELS[e.level]}</Badge>
                <FavoriteStar kind="entry" refKey={e.id} initial={fav.has(e.id)} />
              </div>
              {e.summary && <p className="text-sm text-text-muted">{e.summary}</p>}
              {e.content && <p className="whitespace-pre-wrap text-sm text-text-muted">{e.content}</p>}
              {e.deepContent && <p className="whitespace-pre-wrap border-l-2 border-emerald/50 pl-2 text-sm text-text-muted">{e.deepContent}</p>}
              {e.level !== "discovered" && <p className={cx("text-xs text-text-faint")}>Daha fazlası keşfedildikçe açılacak.</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function EntryEditor({ entry, worlds, defaultCategory, onClose, onSaved }: { entry: DmEntry | null; worlds: { id: string; name: string }[]; defaultCategory: EncyclopediaCategory; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    worldId: entry?.worldId ?? "", category: entry?.category ?? defaultCategory, title: entry?.title ?? "", summary: entry?.summary ?? "", content: entry?.content ?? "",
    deepContent: entry?.deepContent ?? "", secretContent: entry?.secretContent ?? "", tags: tagsOf(entry?.tags).join(", "),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Err>(null);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = {
      worldId: f.worldId || null, category: f.category, title: f.title, summary: f.summary || null, content: f.content || null, deepContent: f.deepContent || null, secretContent: f.secretContent || null,
      tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 10),
    };
    try {
      await api(entry ? `/api/codex/entries/${entry.id}` : "/api/codex/entries", entry ? "PATCH" : "POST", body);
      onSaved();
    } catch (err) {
      setError(toErr(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save} className="space-y-3 rounded-lg border border-gold/40 bg-surface/60 p-4">
      <div className="flex items-center"><h2 className="font-display text-xl text-parchment">{entry ? `Düzenle: ${entry.title}` : "Yeni ansiklopedi kaydı"}</h2><button type="button" className="ml-auto text-text-faint hover:text-parchment" onClick={onClose} aria-label="Kapat"><X size={18} /></button></div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Başlık"><Input required maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Kategori"><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Dünya"><Select value={f.worldId} onChange={(e) => setF({ ...f, worldId: e.target.value })}><option value="">Genel (tüm maceralar)</option>{worlds.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select></Field>
      </div>
      <Field label="Özet" hint="“Duyulmuş” düzeyinde görünür"><Textarea rows={2} maxLength={600} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} /></Field>
      <Field label="İçerik" hint="“Kısmen biliniyor” düzeyinde açılır"><Textarea rows={4} maxLength={6000} value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} /></Field>
      <Field label="Derin bilgi" hint="Yalnızca “Keşfedilmiş” düzeyde"><Textarea rows={3} maxLength={6000} value={f.deepContent} onChange={(e) => setF({ ...f, deepContent: e.target.value })} /></Field>
      <Field label="DM sırrı" hint="Hiçbir düzeyde oyuncuya gönderilmez"><Textarea rows={2} maxLength={6000} value={f.secretContent} onChange={(e) => setF({ ...f, secretContent: e.target.value })} /></Field>
      <Field label="Etiketler" hint="virgülle ayır"><Input value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} placeholder="kuzey, eski tanrılar" /></Field>
      <ErrorBox error={error} />
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Vazgeç</Button><Button type="submit" disabled={busy}><Save size={14} /> {entry ? "Kaydet" : "Ekle"}</Button></div>
    </form>
  );
}
