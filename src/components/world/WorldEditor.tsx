"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, BookOpen, EyeOff, Link2, Map as MapIcon, MapPin, MousePointerClick, Plus, Save, Trash2, X } from "lucide-react";
import { Badge, Button, Field, Input, Select, Textarea, cx } from "@/components/ui";
import { LOCATION_KIND_LABELS, LOCATION_KINDS } from "@/engine/atmosphere";
import { LINK_KINDS, LINK_LABELS, type WorldMapData } from "@/engine/map";
import { KIND_ICONS, WorldMap } from "./WorldMap";

type WorldInfo = {
  id: string; name: string; summary: string | null; description: string | null; history: string | null; geography: string | null; mythology: string | null;
  legends: string | null; magicSystem: string | null; technologyLevel: string | null; atmosphere: string | null; politics: string | null;
};
type Loc = { id: string; name: string; kind: string; summary: string | null; description: string | null; history: string | null; secrets: string | null; isHidden: boolean };

const WORLD_TEXT_FIELDS: { key: keyof WorldInfo; label: string; rows?: number; max: number }[] = [
  { key: "summary", label: "Kısa özet", max: 300 },
  { key: "description", label: "Dünya açıklaması", max: 4000, rows: 5 },
  { key: "history", label: "Tarihçe", max: 8000, rows: 6 },
  { key: "geography", label: "Coğrafya", max: 4000 },
  { key: "politics", label: "Siyasi yapılar", max: 4000 },
  { key: "mythology", label: "Mitoloji", max: 4000 },
  { key: "legends", label: "Efsaneler", max: 4000 },
  { key: "magicSystem", label: "Büyü düzeni", max: 4000 },
  { key: "technologyLevel", label: "Teknoloji seviyesi", max: 300 },
  { key: "atmosphere", label: "Dünya atmosferi", max: 1000 },
];

async function api(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "İşlem başarısız");
  return data;
}

export function WorldEditor({ world, map, locations }: { world: WorldInfo; map: WorldMapData; locations: Loc[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<"map" | "info">("map");
  const [selected, setSelected] = useState<string | null>(null);
  const [placing, setPlacing] = useState<null | "new" | string>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const base = `/api/worlds/${world.id}`;

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const onMap = new Set(map.locations.map((l) => l.id));
  const points = map.locations.map((l) => ({ id: l.id, name: l.name, kind: l.kind, x: l.x, y: l.y, hidden: l.hidden }));
  const sel = locations.find((l) => l.id === selected) ?? null;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/worlds" className="mb-1 inline-flex items-center gap-1 text-xs text-text-muted hover:text-gold-bright"><ArrowLeft size={12} />Dünya Kütüphanesi</Link>
          <h1 className="font-display text-2xl text-parchment sm:text-3xl">{world.name}</h1>
          {world.summary && <p className="mt-1 max-w-2xl text-sm text-text-muted">{world.summary}</p>}
        </div>
        <div role="tablist" className="flex gap-1 rounded-lg border border-line p-1">
          {([["map", <MapIcon key="i" size={14} />, "Harita & mekânlar"], ["info", <BookOpen key="i" size={14} />, "Dünya bilgileri"]] as const).map(([k, icon, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cx("inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm", tab === k ? "bg-gold/15 text-gold-bright" : "text-text-muted hover:text-parchment")}>
              {icon}{label}
            </button>
          ))}
        </div>
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

      {tab === "info" ? (
        <WorldInfoForm world={world} busy={busy} onSave={(d) => run(() => api(base, "PATCH", d))} onDelete={() => run(async () => { await api(base, "DELETE"); router.push("/worlds"); })} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Button variant={placing === "new" ? "primary" : "secondary"} onClick={() => setPlacing(placing === "new" ? null : "new")} disabled={busy}>
                <Plus size={15} />Mekân ekle
              </Button>
              {placing && (
                <span className="inline-flex items-center gap-1.5 text-xs text-gold-bright">
                  <MousePointerClick size={14} />Haritada bir yere tıkla{placing !== "new" && `: ${locations.find((l) => l.id === placing)?.name}`}
                  <button className="text-text-muted hover:text-parchment" onClick={() => setPlacing(null)} aria-label="Vazgeç"><X size={14} /></button>
                </span>
              )}
              {!placing && <span className="text-xs text-text-faint">İşaretleri sürükleyerek taşıyabilirsin.</span>}
            </div>
            <div className={cx("panel overflow-hidden p-1.5", placing && "ring-2 ring-gold/60")}>
              <WorldMap
                mode="dm" width={map.width} height={map.height} points={points} edges={map.links} selectedId={selected}
                ariaLabel={`${world.name} haritası (DM görünümü)`}
                onSelect={(id) => { setSelected(id); setPlacing(null); }}
                onMove={(id, x, y) => run(() => api(`${base}/locations/${id}`, "PATCH", { x, y }))}
                onCanvasClick={(x, y) => {
                  if (placing === "new") {
                    run(async () => {
                      const r = await api(`${base}/locations`, "POST", { name: "Yeni mekân", kind: "landmark", x, y });
                      setSelected(r.id);
                    });
                  } else if (placing) {
                    const id = placing;
                    run(() => api(`${base}/locations/${id}`, "PATCH", { x, y }));
                  } else setSelected(null);
                  setPlacing(null);
                }}
              />
            </div>
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-faint">
              <span className="inline-flex items-center gap-1"><EyeOff size={12} className="text-arcane" />Gizli mekânlar oyunculara yalnızca keşfedilince görünür.</span>
              <span>DM sırları oyunculara hiçbir zaman gönderilmez.</span>
            </p>
          </div>

          <aside className="space-y-4">
            {sel ? (
              <LocationPanel
                key={sel.id} loc={sel} onMap={onMap.has(sel.id)} busy={busy} locations={locations} links={map.links.filter((k) => k.from === sel.id || k.to === sel.id)}
                onSave={(d) => run(() => api(`${base}/locations/${sel.id}`, "PATCH", d))}
                onDelete={() => run(async () => { await api(`${base}/locations/${sel.id}`, "DELETE"); setSelected(null); })}
                onPlace={() => setPlacing(sel.id)}
                onLink={(d) => run(() => api(`${base}/links`, "POST", { fromId: sel.id, ...d }))}
                onUnlink={(id) => run(() => api(`${base}/links/${id}`, "DELETE"))}
                onClose={() => setSelected(null)}
              />
            ) : (
              <div className="panel p-4 text-sm text-text-muted">Düzenlemek için haritada ya da listede bir mekân seç.</div>
            )}
            <LocationList locations={locations} onMap={onMap} selected={selected} onSelect={setSelected} />
          </aside>
        </div>
      )}
    </>
  );
}

function LocationList({ locations, onMap, selected, onSelect }: { locations: Loc[]; onMap: Set<string>; selected: string | null; onSelect: (id: string) => void }) {
  return (
    <div className="panel p-3">
      <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-text-muted">Mekânlar ({locations.length})</p>
      {locations.length === 0 ? (
        <p className="px-1 text-sm text-text-faint">Henüz mekân yok. “Mekân ekle” ile haritaya ilk mekânını koy.</p>
      ) : (
        <ul className="max-h-80 space-y-0.5 overflow-y-auto">
          {locations.map((l) => {
            const Icon = KIND_ICONS[l.kind] ?? MapPin;
            return (
              <li key={l.id}>
                <button onClick={() => onSelect(l.id)} className={cx("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm", selected === l.id ? "bg-gold/15 text-gold-bright" : "text-text hover:bg-surface-2")}>
                  <Icon size={14} className="shrink-0 text-gold-dim" />
                  <span className="truncate">{l.name}</span>
                  {l.isHidden && <EyeOff size={12} className="shrink-0 text-arcane" aria-label="gizli" />}
                  {!onMap.has(l.id) && <Badge className="ml-auto">haritada yok</Badge>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function LocationPanel({
  loc, onMap, busy, locations, links, onSave, onDelete, onPlace, onLink, onUnlink, onClose,
}: {
  loc: Loc; onMap: boolean; busy: boolean; locations: Loc[]; links: WorldMapData["links"];
  onSave: (d: Partial<Loc>) => void; onDelete: () => void; onPlace: () => void;
  onLink: (d: { toId: string; kind: string; isHidden: boolean }) => void; onUnlink: (id: string) => void; onClose: () => void;
}) {
  const [f, setF] = useState(loc);
  const [link, setLink] = useState({ toId: "", kind: "road", isHidden: false });
  const names = useMemo(() => new Map(locations.map((l) => [l.id, l.name])), [locations]);
  const set = <K extends keyof Loc>(k: K, v: Loc[K]) => setF({ ...f, [k]: v });
  const linked = new Set(links.flatMap((k) => [k.from, k.to]));

  return (
    <div className="panel p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="font-display text-parchment">Mekân</p>
        <button aria-label="Kapat" onClick={onClose} className="text-text-muted hover:text-gold-bright"><X size={16} /></button>
      </div>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ name: f.name, kind: f.kind, summary: f.summary || null, description: f.description || null, history: f.history || null, secrets: f.secrets || null, isHidden: f.isHidden });
        }}
      >
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <Field label="Ad"><Input required maxLength={80} value={f.name} onChange={(e) => set("name", e.target.value)} /></Field>
          <Field label="Tür">
            <Select value={f.kind} onChange={(e) => set("kind", e.target.value)}>
              {LOCATION_KINDS.map((k) => <option key={k} value={k}>{LOCATION_KIND_LABELS[k]}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Özet" hint="“Keşfedilmiş” düzeyde oyuncu yalnızca bunu görür."><Textarea className="min-h-14" maxLength={300} value={f.summary ?? ""} onChange={(e) => set("summary", e.target.value)} /></Field>
        <Field label="Açıklama" hint="“Bilinen” düzeyde görünür."><Textarea maxLength={4000} value={f.description ?? ""} onChange={(e) => set("description", e.target.value)} /></Field>
        <Field label="Tarihçe"><Textarea className="min-h-16" maxLength={4000} value={f.history ?? ""} onChange={(e) => set("history", e.target.value)} /></Field>
        <Field label="DM sırları" hint="Yalnızca sen ve AI DM görür."><Textarea className="min-h-16 border-arcane/40" maxLength={4000} value={f.secrets ?? ""} onChange={(e) => set("secrets", e.target.value)} /></Field>
        <label className="flex items-center gap-2 text-sm text-text">
          <input type="checkbox" checked={f.isHidden} onChange={(e) => set("isHidden", e.target.checked)} className="accent-[var(--color-gold)]" />
          Gizli mekân
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}><Save size={15} />Kaydet</Button>
          {!onMap && <Button type="button" variant="secondary" onClick={onPlace}><MapPin size={15} />Haritaya yerleştir</Button>}
          <Button type="button" variant="danger" disabled={busy} onClick={() => confirm(`“${loc.name}” silinsin mi? Bağlantıları da silinir.`) && onDelete()}><Trash2 size={15} />Sil</Button>
        </div>
      </form>

      <div className="mt-5 border-t border-line pt-4">
        <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted"><Link2 size={13} />Bağlantılar</p>
        {links.length === 0 && <p className="text-sm text-text-faint">Bağlantı yok.</p>}
        <ul className="space-y-1">
          {links.map((k) => (
            <li key={k.id} className="flex items-center gap-2 text-sm">
              <span className="truncate text-text">{names.get(k.from === loc.id ? k.to : k.from)}</span>
              <Badge>{LINK_LABELS[k.kind as keyof typeof LINK_LABELS] ?? k.kind}</Badge>
              {k.hidden && <EyeOff size={12} className="text-arcane" aria-label="gizli" />}
              <button className="ml-auto text-text-faint hover:text-danger" aria-label="Bağlantıyı sil" onClick={() => onUnlink(k.id)}><X size={14} /></button>
            </li>
          ))}
        </ul>
        <form
          className="mt-3 grid grid-cols-[1fr_auto] gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (link.toId) onLink(link);
            setLink({ ...link, toId: "" });
          }}
        >
          <Select aria-label="Bağlanacak mekân" value={link.toId} onChange={(e) => setLink({ ...link, toId: e.target.value })}>
            <option value="">Mekân seç…</option>
            {locations.filter((l) => l.id !== loc.id && !linked.has(l.id)).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </Select>
          <Select aria-label="Bağlantı türü" value={link.kind} onChange={(e) => setLink({ ...link, kind: e.target.value })}>
            {LINK_KINDS.map((k) => <option key={k} value={k}>{LINK_LABELS[k]}</option>)}
          </Select>
          <label className="flex items-center gap-2 text-xs text-text-muted">
            <input type="checkbox" checked={link.isHidden} onChange={(e) => setLink({ ...link, isHidden: e.target.checked })} className="accent-[var(--color-gold)]" />Gizli bağlantı
          </label>
          <Button type="submit" variant="secondary" disabled={busy || !link.toId}>Bağla</Button>
        </form>
      </div>
    </div>
  );
}

function WorldInfoForm({ world, busy, onSave, onDelete }: { world: WorldInfo; busy: boolean; onSave: (d: Partial<WorldInfo>) => void; onDelete: () => void }) {
  const [f, setF] = useState(world);
  return (
    <form
      className="panel space-y-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        const out: Partial<WorldInfo> = { name: f.name };
        for (const { key } of WORLD_TEXT_FIELDS) (out as Record<string, string | null>)[key] = (f[key] as string | null)?.trim() || null;
        onSave(out);
      }}
    >
      <Field label="Dünya adı"><Input required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <div className="grid gap-4 md:grid-cols-2">
        {WORLD_TEXT_FIELDS.map(({ key, label, rows, max }) => (
          <Field key={key} label={label} className={rows && rows > 4 ? "md:col-span-2" : undefined}>
            <Textarea rows={rows ?? 3} maxLength={max} value={(f[key] as string | null) ?? ""} onChange={(e) => setF({ ...f, [key]: e.target.value })} />
          </Field>
        ))}
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        <Button type="submit" disabled={busy}><Save size={15} />Kaydet</Button>
        <Button type="button" variant="danger" disabled={busy} onClick={() => confirm(`“${world.name}” ve tüm mekânları kalıcı olarak silinsin mi?`) && onDelete()}><Trash2 size={15} />Dünyayı sil</Button>
      </div>
    </form>
  );
}
