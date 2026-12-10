"use client";
// Bestiary: DM görünümü (tüm SRD + kendi canavarları, tam istatistik) ya da bir kahramanın bildiği kadarı
// (Duyulmuş → Kısmen biliniyor → Keşfedilmiş). Oyuncu görünümü sunucuda filtrelenir.
import { MonsterSketch } from "@/components/sketch/MonsterSketch";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { EyeOff, Pencil, Plus, Skull, Sparkles, Trash2 } from "lucide-react";
import { Badge, Button, EmptyState, Input, Select, cx } from "@/components/ui";
import type { MonsterDef } from "@/content/srd/monsters";
import { CODEX_LEVEL_LABELS, type PlayerMonsterView } from "@/engine/codex";
import { formatCr } from "@/engine/encounter";
import { api, ErrorBox, StudioApiError } from "@/components/studio/shared";
import { DraftCard, GenerateForm, useDrafts } from "@/components/studio/Workshop";
import { FavoriteStar } from "./FavoriteStar";
import { blankMonster, MonsterEditor } from "./MonsterEditor";
import { speedText, StatBlock, StatHeader } from "./StatBlock";

type Err = { message: string; details: string[] } | null;
/** Parşömen zemin üzerinde okunur rozet renkleri */
const LEVEL_CLASS = { heard: "border-[#b89c68] text-[#5a4026]", partial: "border-[#9a6b1f] bg-[#f1dfae] text-[#6b4510]", discovered: "border-[#2f6b4f] bg-[#d9ead8] text-[#1f4d37]" } as const;

export function BestiaryBrowser({ monsters, favorites, characters, initialQ }: { monsters: MonsterDef[]; favorites: string[]; characters: { id: string; name: string }[]; initialQ: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initialQ);
  const [type, setType] = useState("");
  const [cr, setCr] = useState("");
  const [source, setSource] = useState<"" | "srd" | "homebrew">("");
  const [favOnly, setFavOnly] = useState(false);
  const [mode, setMode] = useState<string>("dm");
  const [editing, setEditing] = useState<MonsterDef | null>(null);
  const [showAi, setShowAi] = useState(false);
  const [error, setError] = useState<Err>(null);
  const fav = useMemo(() => new Set(favorites), [favorites]);
  const types = useMemo(() => [...new Set(monsters.map((m) => m.type))].sort((a, b) => a.localeCompare(b, "tr")), [monsters]);

  const needle = q.trim().toLocaleLowerCase("tr");
  const match = (m: { key: string; name: string; type: string; cr?: number; homebrew?: boolean; nameEn?: string }) =>
    (!needle || m.name.toLocaleLowerCase("tr").includes(needle) || !!m.nameEn?.toLowerCase().includes(needle)) &&
    (!type || m.type === type) &&
    (!cr || m.cr === undefined || (cr === "low" ? m.cr <= 1 : cr === "mid" ? m.cr > 1 && m.cr <= 5 : m.cr > 5)) &&
    (!source || (source === "homebrew") === !!m.homebrew) &&
    (!favOnly || fav.has(m.key));

  async function remove(m: MonsterDef) {
    if (!confirm(`"${m.name}" silinsin mi? Bu geri alınamaz.`)) return;
    setError(null);
    try {
      await api(`/api/codex/monsters/${m.key}`, "DELETE");
      router.refresh();
    } catch (e) {
      setError({ message: (e as Error).message, details: e instanceof StudioApiError ? e.details : [] });
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-2">
        <Input className="min-w-48 flex-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Canavar ara…" aria-label="Canavar ara" />
        <Select className="w-44" value={type} onChange={(e) => setType(e.target.value)} aria-label="Tür"><option value="">Tüm türler</option>{types.map((t) => <option key={t} value={t}>{t}</option>)}</Select>
        <Select className="w-40" value={cr} onChange={(e) => setCr(e.target.value)} aria-label="Meydan Okuma"><option value="">Tüm MO</option><option value="low">MO 0–1</option><option value="mid">MO 2–5</option><option value="high">MO 6+</option></Select>
        <Select className="w-40" value={source} onChange={(e) => setSource(e.target.value as typeof source)} aria-label="Kaynak"><option value="">SRD + kendi</option><option value="srd">Yalnızca SRD</option><option value="homebrew">Kendi canavarlarım</option></Select>
        <label className="flex h-10 items-center gap-1.5 text-sm text-text-muted"><input type="checkbox" checked={favOnly} onChange={(e) => setFavOnly(e.target.checked)} /> Favoriler</label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select className="w-64" value={mode} onChange={(e) => setMode(e.target.value)} aria-label="Görünüm">
          <option value="dm">DM görünümü — her şey</option>
          {characters.map((c) => <option key={c.id} value={c.id}>{c.name} ne biliyor?</option>)}
        </Select>
        {mode === "dm" && (
          <>
            <Button variant="secondary" onClick={() => { setShowAi(false); setEditing(blankMonster()); }}><Plus size={14} /> Canavar oluştur</Button>
            <Button variant="ghost" onClick={() => { setEditing(null); setShowAi(!showAi); }}><Sparkles size={14} /> AI ile öner</Button>
          </>
        )}
      </div>
      <ErrorBox error={error} />
      {editing && mode === "dm" && <MonsterEditor key={editing.key || "new"} initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); router.refresh(); }} />}
      {showAi && mode === "dm" && <AiMonsters />}

      {mode === "dm" ? (
        <DmList monsters={monsters.filter(match)} fav={fav} onEdit={(m) => { setShowAi(false); setEditing(m); window.scrollTo({ top: 0, behavior: "smooth" }); }} onDelete={remove} />
      ) : (
        <CharacterList key={mode} characterId={mode} match={match} fav={fav} />
      )}
    </div>
  );
}

function DmList({ monsters, fav, onEdit, onDelete }: { monsters: MonsterDef[]; fav: Set<string>; onEdit: (m: MonsterDef) => void; onDelete: (m: MonsterDef) => void }) {
  if (!monsters.length) return <EmptyState icon={<Skull size={36} />} title="Eşleşen canavar yok">Filtreleri değiştir ya da kendi canavarını oluştur.</EmptyState>;
  return (
    <ul className="grid gap-5 lg:grid-cols-2">
      {monsters.map((m) => (
        <li key={m.key} className="parchment flow-root p-5">
          <MonsterSketch monsterKey={m.key} type={m.type} name={m.name} className="float-right mb-2 ml-4 w-28 rounded border border-[#b89c68] shadow-sm sm:w-32" />
          <div className="flex flex-wrap items-start justify-between gap-2">
            <StatHeader name={m.name} type={m.type} sizeKey={m.size} alignment={m.alignment} />
            <div className="ml-auto flex shrink-0 items-center gap-1">
              {m.homebrew ? <Badge className="border-[#b89c68] text-[#5a4026]">Kendi canavarın</Badge> : <Badge className="border-[#b89c68] text-[#5a4026]">SRD 5.2</Badge>}
              <FavoriteStar kind="monster" refKey={m.key} initial={fav.has(m.key)} className="text-[#7a5a2e]" />
              {m.homebrew && (
                <>
                  <button type="button" className="p-1 text-[#7a5a2e] hover:text-[#5c1520]" onClick={() => onEdit(m)} aria-label={`${m.name} düzenle`}><Pencil size={15} /></button>
                  <button type="button" className="p-1 text-[#7a5a2e] hover:text-[#7a1e2c]" onClick={() => onDelete(m)} aria-label={`${m.name} sil`}><Trash2 size={15} /></button>
                </>
              )}
            </div>
          </div>
          <StatBlock m={m} />
        </li>
      ))}
    </ul>
  );
}

type CharCodex = { character: { name: string }; monsters: PlayerMonsterView[]; hidden: { monsters: number } };

function CharacterList({ characterId, match, fav }: { characterId: string; match: (m: { key: string; name: string; type: string; cr?: number; homebrew?: boolean }) => boolean; fav: Set<string> }) {
  const [data, setData] = useState<CharCodex | null>(null);
  const [error, setError] = useState<Err>(null);
  useEffect(() => {
    let live = true;
    api<CharCodex>(`/api/codex/character/${characterId}`, "GET")
      .then((d) => live && setData(d))
      .catch((e) => live && setError({ message: (e as Error).message, details: [] }));
    return () => { live = false; };
  }, [characterId]);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <p className="text-sm text-text-faint">Yükleniyor…</p>;
  const views = data.monsters.filter((v) => (v.level === "discovered" ? match(v.def) : match({ key: v.key, name: v.name, type: v.type, ...(v.level === "partial" ? { cr: v.cr } : {}) })));
  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 text-sm text-text-muted"><EyeOff size={14} /> {data.character.name} {data.monsters.length} canavarı tanıyor; {data.hidden.monsters} canavar hâlâ bilinmiyor (adları gizli).</p>
      {!views.length ? <EmptyState icon={<Skull size={36} />} title="Henüz bilinen canavar yok">Maceralarda karşılaştıkça, bir NPC'den duydukça ya da bir şey öğrendikçe kayıtlar açılır.</EmptyState> : (
        <ul className="grid gap-5 lg:grid-cols-2">
          {views.map((v) => {
            const key = v.level === "discovered" ? v.def.key : v.key;
            return (
              <li key={key} className="parchment flow-root p-5">
                <MonsterSketch monsterKey={key} type={v.level === "discovered" ? v.def.type : v.type} name={v.level === "discovered" ? v.def.name : v.name} className={cx("float-right mb-2 ml-4 w-28 rounded border border-[#b89c68] shadow-sm sm:w-32", v.level === "heard" && "opacity-60 blur-[0.6px]")} />
                <div className="flex flex-wrap items-start justify-between gap-2">
                  {v.level === "discovered" ? <StatHeader name={v.def.name} type={v.def.type} sizeKey={v.def.size} alignment={v.def.alignment} /> : <StatHeader name={v.name} type={v.type} sizeKey={v.size} />}
                  <div className="flex items-center gap-1">
                    <Badge className={LEVEL_CLASS[v.level]}>{CODEX_LEVEL_LABELS[v.level]}</Badge>
                    <FavoriteStar kind="monster" refKey={key} initial={fav.has(key)} className="text-[#7a5a2e]" />
                  </div>
                </div>
                {v.level === "discovered" ? <StatBlock m={v.def} /> : (
                  <div className="mt-3 space-y-1 text-sm text-[#2b1d10]">
                    {v.level === "partial" && (
                      <>
                        <p><b>Zırh Sınıfı</b> {v.ac} · <b>Can Puanı</b> ~{v.hp} · <b>Hız</b> {speedText(v.speed)}</p>
                        <p><b>Duyular</b> {v.senses || "—"} · <b>Diller</b> {v.languages || "—"}</p>
                        <p><b>Meydan Okuma</b> {formatCr(v.cr)}</p>
                        {v.behavior && <p><b>Davranış</b> {v.behavior}</p>}
                      </>
                    )}
                    <p className="italic text-[#5a4026]">{v.description}</p>
                    {v.habitat && <p><b>Yaşam alanı</b> {v.habitat}</p>}
                    <p className={cx("pt-1 text-xs text-[#7a5a2e]")}>{v.level === "heard" ? "Yalnızca söylentiler… Savaşta karşılaşınca daha fazlası öğrenilir." : "Yenildiğinde tüm istatistikleri keşfedilir."}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function AiMonsters() {
  const { drafts, error, reload } = useDrafts("?kind=monster");
  const pending = drafts?.filter((d) => d.status === "pending") ?? [];
  return (
    <div className="space-y-4">
      <GenerateForm kinds={["monster"]} campaignId={null} onCreated={reload} />
      <ErrorBox error={error} />
      {pending.map((d) => <DraftCard key={d.id} draft={d} onDone={reload} />)}
    </div>
  );
}
