"use client";
// Macera Atölyesi — AI destekli tasarım. Öneri üret → önizle → düzenle → kabul et ya da reddet.
// AI'ın ürettiği hiçbir şey DM kabul etmeden kampanyaya/Bestiary'ye eklenmez; kabulde sunucu yeniden doğrular.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, Sparkles, Trash2, X } from "lucide-react";
import { Badge, Button, Field, Input, Select, Textarea, cx } from "@/components/ui";
import { DAMAGE_TYPES, SIZES, SKILLS } from "@/content/srd/core";
import { LIGHTINGS, MOODS, TIMES, WEATHERS } from "@/engine/atmosphere";
import { WORKSHOP_KIND_INFO, WORKSHOP_KINDS, type WorkshopKind } from "@/server/workshop/kinds";
import { api, ErrorBox, StudioApiError } from "./shared";
import type { StudioView } from "./types";

export interface DraftView {
  id: string;
  kind: WorkshopKind;
  label: string;
  campaignId: string | null;
  targetId: string | null;
  prompt: string | null;
  status: "pending" | "accepted" | "rejected";
  payload: unknown;
  applied: Record<string, unknown> | null;
  provider: string;
  model: string;
  createdAt: string;
  notes: string[];
}

type Err = { message: string; details: string[] } | null;
const toErr = (e: unknown): Err => ({ message: (e as Error).message, details: e instanceof StudioApiError ? e.details : [] });

// ─────────────────────────────── alan etiketleri ve seçenekleri ───────────────────────────────

const LABELS: Record<string, string> = {
  ideas: "Fikirler", name: "Ad", genre: "Tür", theme: "Tema", pitch: "Özet", conflict: "Çatışma", antagonist: "Antagonist", hook: "Kanca",
  summary: "Özet", playerIntro: "Oyuncuya tanıtım", mainStory: "Ana hikâye", mainConflict: "Ana çatışma", turningPoints: "Dönüm noktaları", secrets: "Sırlar",
  npcs: "NPC'ler", species: "Halk / ırk", age: "Yaş", occupation: "Meslek", appearance: "Görünüş", personality: "Kişilik", speechStyle: "Konuşma tarzı",
  motivation: "Motivasyon", goal: "Hedef", fear: "Korku", backstory: "Geçmiş", knowledge: "Bildikleri", defaultAttitude: "Tutum", dialogue: "Replikler",
  quests: "Görevler", kind: "Tür", description: "Açıklama", xpReward: "XP ödülü", giver: "Veren NPC", objectives: "Hedefler", optional: "İsteğe bağlı", hidden: "Gizli",
  encounters: "Karşılaşmalar", monsters: "Canavarlar", key: "Canavar anahtarı", count: "Adet",
  lines: "Replikler", situation: "Durum", line: "Replik",
  options: "Yollar", label: "Seçenek metni", skill: "Beceri", dc: "KS", failureText: "Başarısızlık metni", sceneName: "Yeni sahne", sceneDescription: "Sahne açıklaması", mood: "Hava",
  endings: "Sonlar", title: "Başlık",
  lightLevel: "Işık", timeOfDay: "Saat", weather: "Hava durumu", possibleEvents: "Olası olaylar", dmNotes: "DM notları",
  issues: "Bulgular", severity: "Önem", detail: "Ayrıntı", suggestion: "Öneri",
  monster: "Canavar", type: "Tür", size: "Boyut", alignment: "Yönelim", ac: "ZS", hp: "CP", hitDice: "Can zarı", speedWalk: "Yürüme (ft)", speedFly: "Uçma (ft)", speedSwim: "Yüzme (ft)",
  str: "GÜÇ", dex: "ÇEV", con: "DAY", int: "ZEK", wis: "BİL", cha: "KAR", cr: "Meydan Okuma", senses: "Duyular", languages: "Diller",
  resistances: "Dirençler", immunities: "Bağışıklıklar", conditionImmunities: "Durum bağışıklıkları", traits: "Özellikler", actions: "Eylemler",
  attackBonus: "Saldırı bonusu", damage: "Hasar zarı", damageType: "Hasar türü", habitat: "Yaşam alanı", behavior: "Davranış", lore: "Hikâye geçmişi",
};
const LONG = new Set(["pitch", "conflict", "antagonist", "summary", "playerIntro", "mainStory", "mainConflict", "turningPoints", "secrets", "appearance", "personality", "motivation", "goal", "backstory", "knowledge", "description", "sceneDescription", "possibleEvents", "dmNotes", "detail", "suggestion", "lore", "behavior", "line", "failureText"]);
const COMMA_LISTS = new Set(["resistances", "immunities", "conditionImmunities"]);

function optionsFor(key: string, parent: string): [string, string][] | null {
  const pairs = (xs: readonly string[]) => xs.map((x) => [x, x] as [string, string]);
  switch (key) {
    case "mood": return pairs(MOODS);
    case "lightLevel": return pairs(LIGHTINGS);
    case "timeOfDay": return pairs(TIMES);
    case "weather": return [["", "—"], ...pairs(WEATHERS)];
    case "defaultAttitude": return [["hostile", "Düşman"], ["unfriendly", "Soğuk"], ["neutral", "Tarafsız"], ["friendly", "Dostça"], ["helpful", "Yardımsever"]];
    case "severity": return [["error", "Hata"], ["warning", "Uyarı"], ["info", "Bilgi"]];
    case "size": return Object.entries(SIZES).map(([k, v]) => [k, typeof v === "string" ? v : k]);
    case "damageType": return [["", "— (saldırı değil)"], ...Object.entries(DAMAGE_TYPES).map(([k, v]) => [k, typeof v === "string" ? v : k] as [string, string])];
    case "skill": return [["", "—"], ...Object.entries(SKILLS).map(([k, v]) => [k, (v as { tr?: string }).tr ?? k] as [string, string])];
    case "kind":
      if (parent === "quests") return [["main", "Ana"], ["side", "Yan"], ["personal", "Kişisel"]];
      if (parent === "options") return [["plain", "Doğrudan"], ["check", "Beceri kontrolü"]];
      if (parent === "endings") return [["victory", "Zafer"], ["defeat", "Yenilgi"], ["neutral", "Nötr"]];
      return null;
  }
  return null;
}

const sm = "h-8 py-1 text-xs";

/** Öneri yükü için genel düzenleyici: nesne → alanlar, dizi → öğeler, metin/sayı/mantıksal → giriş. */
function ValueEditor({ value, onChange, k, parent }: { value: unknown; onChange: (v: unknown) => void; k: string; parent: string }) {
  if (typeof value === "string") {
    const opts = optionsFor(k, parent);
    if (opts) return <Select className={sm} value={value} onChange={(e) => onChange(e.target.value)} aria-label={LABELS[k] ?? k}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>;
    if (LONG.has(k) || value.length > 90) return <Textarea rows={Math.min(8, Math.max(2, Math.ceil(value.length / 90)))} className="text-sm" value={value} onChange={(e) => onChange(e.target.value)} aria-label={LABELS[k] ?? k} />;
    return <Input className={sm} value={value} onChange={(e) => onChange(e.target.value)} aria-label={LABELS[k] ?? k} />;
  }
  if (typeof value === "number") return <Input className={cx(sm, "w-24")} type="number" step={k === "cr" ? "any" : 1} value={value} onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))} aria-label={LABELS[k] ?? k} />;
  if (typeof value === "boolean") return <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} aria-label={LABELS[k] ?? k} />;
  if (Array.isArray(value)) {
    if (COMMA_LISTS.has(k)) return <Input className={sm} value={(value as string[]).join(", ")} onChange={(e) => onChange(e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} placeholder="anahtar, anahtar" aria-label={LABELS[k] ?? k} />;
    const isObj = value.length > 0 && typeof value[0] === "object";
    return (
      <div className="space-y-1.5">
        {value.map((item, i) => (
          <div key={i} className={cx("flex items-start gap-1.5", isObj && "rounded border border-line/60 p-2")}>
            <div className="min-w-0 flex-1"><ValueEditor value={item} k={k} parent={parent} onChange={(v) => onChange(value.map((x, j) => (j === i ? v : x)))} /></div>
            {value.length > 1 && <button type="button" className="text-text-faint hover:text-danger" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Öğeyi çıkar"><Trash2 size={13} /></button>}
          </div>
        ))}
        {!isObj && <Button type="button" variant="ghost" className="h-7 px-2 text-xs" onClick={() => onChange([...value, ""])}>+ ekle</Button>}
      </div>
    );
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        {entries.map(([ck, cv]) => {
          const wide = Array.isArray(cv) || (typeof cv === "string" && (LONG.has(ck) || cv.length > 90));
          return (
            <label key={ck} className={cx("block space-y-0.5", wide && "sm:col-span-2")}>
              <span className="text-[11px] uppercase tracking-wider text-text-faint">{LABELS[ck] ?? ck}</span>
              <ValueEditor value={cv} k={ck} parent={k} onChange={(v) => onChange({ ...(value as Record<string, unknown>), [ck]: v })} />
            </label>
          );
        })}
      </div>
    );
  }
  return null;
}

/** Üst düzeydeki seçilebilir liste (fikirler, NPC'ler, görevler…) */
const LIST_KEY: Partial<Record<WorkshopKind, string>> = { idea: "ideas", npc: "npcs", quest: "quests", encounter: "encounters", branches: "options", endings: "endings" };

function itemTitle(item: unknown, i: number) {
  const o = item as Record<string, unknown>;
  return String(o.name ?? o.title ?? o.label ?? o.sceneName ?? `#${i + 1}`);
}

// ─────────────────────────────── öneri kartı ───────────────────────────────

export function DraftCard({ draft, onDone, context }: { draft: DraftView; onDone: () => void; context?: { scenes?: { id: string; name: string }[]; npcs?: { id: string; name: string }[] } }) {
  const router = useRouter();
  const [payload, setPayload] = useState<unknown>(draft.payload);
  const listKey = LIST_KEY[draft.kind];
  const list = listKey ? ((payload as Record<string, unknown[]>)[listKey] ?? []) : [];
  const [pick, setPick] = useState<number[]>(() => (draft.kind === "idea" ? [0] : list.map((_, i) => i)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Err>(null);
  const target = draft.targetId ? [...(context?.scenes ?? []), ...(context?.npcs ?? [])].find((x) => x.id === draft.targetId)?.name : null;

  async function decide(action: "accept" | "reject") {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ applied?: { campaignId?: string; monsterKey?: string } }>(`/api/workshop/drafts/${draft.id}`, "POST", action === "accept" ? { action, payload, ...(listKey ? { pick } : {}) } : { action });
      router.refresh();
      onDone();
      if (action === "accept" && draft.kind === "idea" && !draft.campaignId && r.applied?.campaignId) router.push(`/studio/${r.applied.campaignId}?tab=overview`);
    } catch (e) {
      setError(toErr(e));
    } finally {
      setBusy(false);
    }
  }

  const statusBadge = draft.status === "accepted" ? <Badge tone="emerald">Kabul edildi</Badge> : draft.status === "rejected" ? <Badge>Reddedildi</Badge> : <Badge tone="gold">Önizleme</Badge>;
  return (
    <article className="space-y-3 rounded-lg border border-line bg-surface/40 p-4">
      <header className="flex flex-wrap items-center gap-2">
        <Sparkles size={15} className="text-arcane" />
        <h3 className="font-display text-lg text-parchment">{draft.label}</h3>
        {target && <span className="text-sm text-text-muted">· {target}</span>}
        {statusBadge}
        <span className="ml-auto text-xs text-text-faint">{draft.model} · {new Date(draft.createdAt).toLocaleString("tr-TR")}</span>
      </header>
      {draft.prompt && <p className="text-sm italic text-text-muted">“{draft.prompt}”</p>}
      {draft.notes.length > 0 && (
        <ul className="space-y-0.5 rounded-md border border-gold/30 bg-gold/5 p-2 text-xs text-text-muted">{draft.notes.map((n) => <li key={n}>• {n}</li>)}</ul>
      )}
      {draft.status === "pending" ? (
        <>
          {listKey ? (
            <div className="space-y-2">
              {list.map((item, i) => (
                <div key={i} className={cx("rounded-md border p-3", pick.includes(i) ? "border-gold/50" : "border-line opacity-60")}>
                  <label className="mb-2 flex items-center gap-2 text-sm text-parchment">
                    <input
                      type={draft.kind === "idea" ? "radio" : "checkbox"}
                      name={`pick-${draft.id}`}
                      checked={pick.includes(i)}
                      onChange={(e) => setPick(draft.kind === "idea" ? [i] : e.target.checked ? [...pick, i].sort() : pick.filter((x) => x !== i))}
                    />
                    <span className="font-semibold">{itemTitle(item, i)}</span>
                    <span className="text-xs text-text-faint">{draft.kind === "idea" ? "bunu seç" : "kabul edilecekler arasında"}</span>
                  </label>
                  <ValueEditor value={item} k={listKey} parent={listKey} onChange={(v) => setPayload({ ...(payload as object), [listKey]: list.map((x, j) => (j === i ? v : x)) })} />
                </div>
              ))}
            </div>
          ) : (
            <ValueEditor value={payload} k={draft.kind} parent="" onChange={setPayload} />
          )}
          <ErrorBox error={error} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" disabled={busy} onClick={() => decide("reject")}><X size={14} /> Reddet</Button>
            <Button type="button" disabled={busy || (!!listKey && pick.length === 0)} onClick={() => decide("accept")}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} {draft.kind === "review" ? "Okudum" : draft.kind === "idea" && !draft.campaignId ? "Kampanya olarak kur" : "Kabul et ve ekle"}
            </Button>
          </div>
        </>
      ) : draft.status === "accepted" ? (
        <AppliedSummary draft={draft} />
      ) : null}
    </article>
  );
}

function AppliedSummary({ draft }: { draft: DraftView }) {
  const a = draft.applied ?? {};
  const n = (k: string) => (Array.isArray(a[k]) ? (a[k] as unknown[]).length : 0);
  const parts = [
    a.campaignId && draft.kind === "idea" ? <Link key="c" className="text-gold hover:underline" href={`/studio/${a.campaignId as string}?tab=overview`}>Kampanyayı aç</Link> : null,
    n("npcIds") ? `${n("npcIds")} NPC eklendi` : null,
    n("questIds") ? `${n("questIds")} görev eklendi` : null,
    n("encounterIds") ? `${n("encounterIds")} karşılaşma eklendi` : null,
    n("sceneIds") ? `${n("sceneIds")} sahne eklendi` : null,
    Array.isArray(a.fields) ? `${(a.fields as string[]).length} alan güncellendi` : null,
    a.monsterKey ? <Link key="m" className="text-gold hover:underline" href={`/bestiary?q=${encodeURIComponent(String((draft.payload as { monster?: { name?: string } }).monster?.name ?? ""))}`}>Bestiary'de gör</Link> : null,
    a.npcId ? "NPC replikleri eklendi" : null,
    a.sceneId ? "Sahne güncellendi" : null,
    typeof a.count === "number" ? `${a.count} sır eklendi` : null,
  ].filter(Boolean);
  return <p className="flex flex-wrap gap-x-3 text-sm text-emerald">{parts.length ? parts.map((p, i) => <span key={i}>{p}</span>) : "Uygulandı."}</p>;
}

// ─────────────────────────────── öneri üretme formu ───────────────────────────────

export function GenerateForm({ kinds, campaignId, scenes = [], npcs = [], onCreated }: { kinds: WorkshopKind[]; campaignId: string | null; scenes?: { id: string; name: string; ending?: boolean }[]; npcs?: { id: string; name: string }[]; onCreated: () => void }) {
  const [kind, setKind] = useState<WorkshopKind>(kinds[0]);
  const [targetId, setTargetId] = useState("");
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Err>(null);
  const info = WORKSHOP_KIND_INFO[kind];
  // Karar ve son eklemek yalnızca son olmayan sahnelerde anlamlı
  const targetList = info.target === "scene" || kind === "endings" ? (kind === "scene" ? scenes : scenes.filter((x) => !x.ending)) : info.target === "npc" ? npcs : null;

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/workshop/drafts", "POST", { kind, campaignId, targetId: targetId || null, ...(prompt.trim() ? { prompt: prompt.trim() } : {}) });
      setPrompt("");
      onCreated();
    } catch (err) {
      setError(toErr(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={generate} className="space-y-3 rounded-lg border border-arcane/30 bg-arcane/5 p-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
        <Field label="Ne önerilsin?" hint={info.hint}>
          <Select value={kind} onChange={(e) => { setKind(e.target.value as WorkshopKind); setTargetId(""); }}>
            {kinds.map((k) => <option key={k} value={k}>{WORKSHOP_KIND_INFO[k].label}</option>)}
          </Select>
        </Field>
        {targetList && (
          <Field label={info.target === "npc" ? "NPC" : kind === "endings" ? "Bağlanacak sahne (isteğe bağlı)" : "Sahne"}>
            <Select value={targetId} onChange={(e) => setTargetId(e.target.value)} required={kind !== "endings"}>
              <option value="">{kind === "endings" ? "— bağlama —" : "Seç…"}</option>
              {targetList.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </Field>
        )}
      </div>
      <Field label="İsteğin (isteğe bağlı)"><Textarea rows={2} maxLength={1000} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="ör. Köylüleri kurtarma kararı etrafında dört farklı yol; biri ihanetle bitsin." /></Field>
      <ErrorBox error={error} />
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-text-faint">Tek bir AI çağrısı yapılır; sonuç önizleme olarak gelir ve sen kabul etmeden hiçbir şey eklenmez.</p>
        <Button type="submit" disabled={busy}>{busy ? <><Loader2 size={14} className="animate-spin" /> AI düşünüyor…</> : <><Sparkles size={14} /> Öneri üret</>}</Button>
      </div>
    </form>
  );
}

/** Öneri listesini yükleyen kanca */
export function useDrafts(query: string) {
  const [drafts, setDrafts] = useState<DraftView[] | null>(null);
  const [error, setError] = useState<Err>(null);
  const load = useCallback(async () => {
    try {
      const r = await api<{ drafts: DraftView[] }>(`/api/workshop/drafts${query}`, "GET");
      setDrafts(r.drafts);
    } catch (e) {
      setError(toErr(e));
    }
  }, [query]);
  useEffect(() => {
    // İlk yükleme: öneriler istemcide çekilir (sayfa sunucu bileşeni AI taslaklarını taşımaz).
    void load(); // eslint-disable-line react-hooks/set-state-in-effect
  }, [load]);
  return { drafts, error, reload: load };
}

// ─────────────────────────────── kampanya sekmesi ───────────────────────────────

export function WorkshopPanel({ view }: { view: StudioView }) {
  const { drafts, error, reload } = useDrafts(`?campaignId=${view.campaign.id}`);
  const [showDone, setShowDone] = useState(false);
  const scenes = view.scenes.map((s) => ({ id: s.id, name: s.name, ending: !!s.endingKind }));
  const npcs = view.npcs.map((n) => ({ id: n.id, name: n.name }));
  const kinds = WORKSHOP_KINDS.filter((k) => k !== "monster");
  const pending = drafts?.filter((d) => d.status === "pending") ?? [];
  const done = drafts?.filter((d) => d.status !== "pending") ?? [];
  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl text-parchment">Macera Atölyesi</h2>
        <p className="text-sm text-text-muted">AI'dan hikâye, NPC, yan görev, karşılaşma, sır, diyalog, alternatif yol, son ve sahne önerileri iste; tutarsızlıkları inceletebilirsin. Her öneriyi önizle, düzenle, sonra kabul et ya da reddet.</p>
      </div>
      <GenerateForm kinds={kinds} campaignId={view.campaign.id} scenes={scenes} npcs={npcs} onCreated={reload} />
      <ErrorBox error={error} />
      {drafts === null ? <p className="text-sm text-text-faint">Öneriler yükleniyor…</p> : pending.length === 0 ? <p className="text-sm text-text-faint">Bekleyen öneri yok.</p> : null}
      <div className="space-y-4">{pending.map((d) => <DraftCard key={d.id} draft={d} onDone={reload} context={{ scenes, npcs }} />)}</div>
      {done.length > 0 && (
        <div>
          <button type="button" className="text-sm text-text-muted hover:text-parchment" onClick={() => setShowDone(!showDone)}>{showDone ? "▾" : "▸"} Geçmiş öneriler ({done.length})</button>
          {showDone && <div className="mt-3 space-y-3">{done.map((d) => <DraftCard key={d.id} draft={d} onDone={reload} context={{ scenes, npcs }} />)}</div>}
        </div>
      )}
    </div>
  );
}
