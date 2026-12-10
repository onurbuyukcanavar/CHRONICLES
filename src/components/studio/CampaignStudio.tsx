"use client";
// DM Stüdyosu kampanya çalışma alanı: Kampanya Oluşturucu, Sahne Düzenleyici (grafik), NPC/Görev/Karşılaşma yöneticileri, oturumlar.
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, BookOpen, CheckCircle2, ClipboardCheck, Globe2, Network, Plus, Radio, Rocket, Save, ScrollText, Sparkles, Swords, Trash2, UserRound } from "lucide-react";
import { Badge, Button, ButtonLink, Field, Input, Select, Textarea, cx } from "@/components/ui";
import type { Effect } from "@/engine/gamebook";
import { EncounterBuilder, NpcManager, QuestManager } from "./Managers";
import { SceneEditor } from "./SceneEditor";
import { ReportPanel } from "./ReportPanel";
import { WorkshopPanel } from "./Workshop";
import { defaultPos, SceneGraph, type GraphScene } from "./SceneGraph";
import { api, ErrorBox, useRun, type EffectCtx } from "./shared";
import type { StudioView } from "./types";

export type Tab = "overview" | "scenes" | "npcs" | "quests" | "encounters" | "workshop" | "report" | "sessions";
const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
  { key: "overview", label: "Kampanya", icon: <BookOpen size={14} /> },
  { key: "scenes", label: "Sahneler", icon: <Network size={14} /> },
  { key: "npcs", label: "NPC'ler", icon: <UserRound size={14} /> },
  { key: "quests", label: "Görevler", icon: <ScrollText size={14} /> },
  { key: "encounters", label: "Karşılaşmalar", icon: <Swords size={14} /> },
  { key: "workshop", label: "Atölye (AI)", icon: <Sparkles size={14} /> },
  { key: "report", label: "Doğrulama", icon: <ClipboardCheck size={14} /> },
  { key: "sessions", label: "Oturumlar", icon: <Radio size={14} /> },
];

const asEffects = (v: unknown): Effect[] => (Array.isArray(v) ? (v as Effect[]) : []);

export function CampaignStudio({ view, initialTab = "scenes" }: { view: StudioView; initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const c = view.campaign;
  const valid = view.errors.length === 0;
  const counts: Partial<Record<Tab, number>> = { scenes: view.scenes.length, npcs: view.npcs.length, quests: view.quests.length, encounters: view.encounters.length, sessions: view.sessions.length };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/studio" className="text-text-faint hover:text-parchment" aria-label="Stüdyoya dön"><ArrowLeft size={18} /></Link>
        <div>
          <p className="text-xs uppercase tracking-widest text-gold-dim">Campaign Builder</p>
          <h1 className="font-display text-2xl text-parchment">{c.name}</h1>
        </div>
        <Badge tone={c.status === "published" ? "emerald" : "default"}>{c.status === "published" ? "Yayında" : "Taslak"}</Badge>
        <PublishBar view={view} />
      </div>

      {!valid && (
        <details className="rounded-md border border-ember/40 bg-ember/5 p-3 text-sm">
          <summary className="flex cursor-pointer items-center gap-2 text-ember"><AlertTriangle size={14} /> Kampanya henüz oynanabilir değil — {view.errors.length} sorun</summary>
          <ul className="mt-2 list-disc space-y-0.5 pl-6 text-text-muted">{view.errors.slice(0, 30).map((e) => <li key={e}>{e}</li>)}</ul>
        </details>
      )}

      <nav className="flex flex-wrap gap-1 border-b border-line" aria-label="Stüdyo sekmeleri">
        {TABS.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)} className={cx("-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm", tab === t.key ? "border-gold text-parchment" : "border-transparent text-text-muted hover:text-parchment")}>
            {t.icon} {t.label} {counts[t.key] != null && <span className="text-xs text-text-faint">{counts[t.key]}</span>}
          </button>
        ))}
      </nav>

      {tab === "overview" && <CampaignForm view={view} />}
      {tab === "scenes" && <ScenesTab view={view} />}
      {tab === "npcs" && <NpcManager view={view} />}
      {tab === "quests" && <QuestManager view={view} />}
      {tab === "encounters" && <EncounterBuilder view={view} />}
      {tab === "workshop" && <WorkshopPanel view={view} />}
      {tab === "report" && <ReportPanel view={view} onJump={() => setTab("scenes")} />}
      {tab === "sessions" && <SessionsTab view={view} />}
    </div>
  );
}

function PublishBar({ view }: { view: StudioView }) {
  const { busy, error, run } = useRun();
  const valid = view.errors.length === 0;
  return (
    <div className="ml-auto flex flex-wrap items-center gap-2">
      {valid ? <span className="flex items-center gap-1 text-xs text-emerald"><CheckCircle2 size={14} /> Doğrulandı</span> : null}
      {view.campaign.status !== "published" && (
        <Button variant="secondary" disabled={busy || !valid} onClick={() => run(() => api(`/api/studio/campaigns/${view.campaign.id}/publish`, "POST"))} title={valid ? undefined : "Önce doğrulama sorunlarını düzelt"}>
          <Rocket size={14} /> Yayınla
        </Button>
      )}
      <ButtonLink href={`/adventure?campaign=${view.campaign.id}`} variant={valid ? "primary" : "ghost"} aria-disabled={!valid} className={cx(!valid && "pointer-events-none opacity-50")}>
        Oyna / test et
      </ButtonLink>
      {error && <div className="w-full"><ErrorBox error={error} /></div>}
    </div>
  );
}

// ─────────────────────────────── kampanya bilgisi ───────────────────────────────

const CAMPAIGN_TEXT: { key: "summary" | "playerIntro" | "mainStory" | "mainConflict" | "antagonist" | "turningPoints" | "secrets"; label: string; rows: number; max: number; hint?: string }[] = [
  { key: "summary", label: "Açıklama", rows: 2, max: 500 },
  { key: "playerIntro", label: "Oyuncuya tanıtım", rows: 3, max: 1500, hint: "Macera seçerken oyuncunun gördüğü metin" },
  { key: "mainStory", label: "Ana hikâye", rows: 6, max: 6000 },
  { key: "mainConflict", label: "Ana çatışma", rows: 3, max: 2000 },
  { key: "antagonist", label: "Ana antagonist", rows: 3, max: 2000 },
  { key: "turningPoints", label: "Dönüm noktaları ve alternatif yollar", rows: 4, max: 4000 },
  { key: "secrets", label: "Gizli sırlar", rows: 4, max: 6000, hint: "Yalnızca DM — oyuncuya asla gönderilmez" },
];

function CampaignForm({ view }: { view: StudioView }) {
  const router = useRouter();
  const c = view.campaign;
  const { busy, error, run } = useRun();
  const [f, setF] = useState({
    name: c.name, tone: c.tone ?? "", genre: c.genre ?? "", theme: c.theme ?? "", difficulty: c.difficulty, recommendedLevel: c.recommendedLevel, worldId: c.worldId ?? "",
    ...Object.fromEntries(CAMPAIGN_TEXT.map((t) => [t.key, (c[t.key] as string | null) ?? ""])),
  } as Record<string, string | number>);
  const endings = view.scenes.filter((s) => s.endingKind);
  const side = view.quests.filter((q) => q.kind !== "main");

  return (
    <form className="space-y-5" onSubmit={(e) => {
      e.preventDefault();
      if (f.worldId !== (c.worldId ?? "") && c.worldId && !confirm("Dünyayı değiştirmek sahne ve NPC mekân bağlantılarını temizler. Devam?")) return;
      run(() => api(`/api/studio/campaigns/${c.id}`, "PATCH", {
        name: f.name, tone: String(f.tone).trim() || null, genre: String(f.genre).trim() || null, theme: String(f.theme).trim() || null, difficulty: f.difficulty, recommendedLevel: Number(f.recommendedLevel), worldId: f.worldId || null,
        ...Object.fromEntries(CAMPAIGN_TEXT.map((t) => [t.key, String(f[t.key]).trim() || null])),
      }));
    }}>
      <ErrorBox error={error} />
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Kampanya adı" className="sm:col-span-2"><Input value={String(f.name)} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Önerilen seviye"><Input type="number" min={1} max={20} value={f.recommendedLevel} onChange={(e) => setF({ ...f, recommendedLevel: Number(e.target.value) })} /></Field>
        <Field label="Zorluk"><Select value={String(f.difficulty)} onChange={(e) => setF({ ...f, difficulty: e.target.value })}><option value="story">Hikâye</option><option value="normal">Dengeli</option><option value="hard">Zorlu</option></Select></Field>
        <Field label="Dünya" className="sm:col-span-2" hint="Mekânlar, harita ve keşif bu dünyadan gelir">
          <Select value={String(f.worldId)} onChange={(e) => setF({ ...f, worldId: e.target.value })}><option value="">— dünya yok —</option>{view.worlds.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select>
        </Field>
        <Field label="Atmosfer / ton" className="sm:col-span-2"><Input value={String(f.tone)} maxLength={40} placeholder="karanlık, gizemli…" onChange={(e) => setF({ ...f, tone: e.target.value })} /></Field>
        <Field label="Tür" className="sm:col-span-2"><Input value={String(f.genre)} maxLength={60} placeholder="gizem, korku, keşif, siyasi entrika…" onChange={(e) => setF({ ...f, genre: e.target.value })} /></Field>
        <Field label="Hikâye teması" className="sm:col-span-2"><Input value={String(f.theme)} maxLength={200} placeholder="ihanet, kurtuluşun bedeli…" onChange={(e) => setF({ ...f, theme: e.target.value })} /></Field>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {CAMPAIGN_TEXT.map((t) => (
          <Field key={t.key} label={t.label} hint={t.hint} className={t.key === "mainStory" ? "md:col-span-2" : undefined}>
            <Textarea rows={t.rows} maxLength={t.max} value={String(f[t.key])} onChange={(e) => setF({ ...f, [t.key]: e.target.value })} />
          </Field>
        ))}
      </div>
      <div className="grid gap-3 text-sm sm:grid-cols-3">
        <Summary title="Farklı sonlar" items={endings.map((s) => `${s.endingTitle || s.name} (${s.endingKind === "victory" ? "zafer" : s.endingKind === "defeat" ? "yenilgi" : "nötr"})`)} />
        <Summary title="Yan görevler ve zincirler" items={side.map((q) => q.name + (q.parentQuestId ? ` ← ${view.quests.find((x) => x.id === q.parentQuestId)?.name ?? ""}` : ""))} />
        <Summary title="Önemli NPC'ler" items={view.npcs.map((n) => n.name)} />
      </div>
      <div className="flex justify-between">
        <Button type="button" variant="ghost" disabled={busy} onClick={() => confirm(`"${c.name}" kampanyası ve tüm sahneleri silinsin mi? Bu geri alınamaz.`) && run(async () => { await api(`/api/studio/campaigns/${c.id}`, "DELETE"); router.push("/studio"); }, false)}>
          <Trash2 size={14} /> Kampanyayı sil
        </Button>
        <Button type="submit" disabled={busy}><Save size={14} /> Kaydet</Button>
      </div>
    </form>
  );
}

function Summary({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-md border border-line p-3">
      <p className="mb-1 font-display text-parchment">{title}</p>
      {items.length ? <ul className="space-y-0.5 text-text-muted">{items.slice(0, 10).map((i) => <li key={i} className="truncate">• {i}</li>)}</ul> : <p className="text-text-faint">—</p>}
    </div>
  );
}

// ─────────────────────────────── sahneler ───────────────────────────────

function ScenesTab({ view }: { view: StudioView }) {
  const [selected, setSelected] = useState<string | null>(view.scenes.find((s) => s.isStart)?.id ?? view.scenes[0]?.id ?? null);
  const { busy, error, run } = useRun();
  const base = `/api/studio/campaigns/${view.campaign.id}`;
  const scene = view.scenes.find((s) => s.id === selected);

  const graph: GraphScene[] = useMemo(() => view.scenes.map((s) => ({
    id: s.id, name: s.name, isStart: s.isStart, endingKind: s.endingKind, nodeX: s.nodeX, nodeY: s.nodeY,
    edges: [
      ...s.choices.flatMap((c) => c.outcomes.filter((o) => o.toSceneId).map((o) => ({ to: o.toSceneId!, label: `${c.label} (${o.kind})`, kind: (o.kind === "default" ? "plain" : o.kind) as GraphScene["edges"][number]["kind"] }))),
      ...(Array.isArray(s.triggers) ? (s.triggers as { id: string; goto?: string | null }[]) : []).filter((t) => t.goto).map((t) => ({ to: t.goto!, label: `Koşullu olay ${t.id}`, kind: "trigger" as const })),
    ],
  })), [view.scenes]);

  const ctx: EffectCtx = useMemo(() => {
    const flags = new Map<string, string>();
    for (const s of view.scenes) {
      for (const o of s.objects) {
        if (o.isHidden) flags.set(`obj:${o.id}`, `Bulundu: ${o.name} (${s.name})`);
        if (o.isInteractive) flags.set(`used:${o.id}`, `İncelendi: ${o.name} (${s.name})`);
      }
      const all: Effect[] = [...asEffects(s.onEnter), ...s.choices.flatMap((c) => c.outcomes.flatMap((o) => asEffects(o.effects)))];
      for (const e of all) if (e.type === "flag" && !flags.has(e.flag)) flags.set(e.flag, e.flag);
    }
    return {
      quests: view.quests.map((q) => ({ id: q.id, name: q.name, objectives: q.objectives.map((o) => ({ id: o.id, description: o.description })) })),
      npcs: view.npcs.map((n) => ({ id: n.id, name: n.name })),
      places: view.locations.map((l) => ({ id: l.id, name: l.name })),
      flags: [...flags].map(([key, label]) => ({ key, label })),
      codex: [
        ...view.monsters.map((m) => ({ ref: `monster:${m.key}`, name: `Canavar: ${m.name}` })),
        ...view.entries.map((e) => ({ ref: `entry:${e.id}`, name: `Ansiklopedi: ${e.title}` })),
      ],
    };
  }, [view]);

  const [pending, setPending] = useState<{ from: string; to: string; label: string } | null>(null);
  const nameOf = (id: string) => view.scenes.find((x) => x.id === id)?.name ?? "?";
  async function connect() {
    if (!pending) return;
    const ok = await run(() => api(`${base}/connect`, "POST", { fromId: pending.from, toId: pending.to, label: pending.label }));
    if (ok !== undefined) {
      setSelected(pending.from);
      setPending(null);
    }
  }

  async function addScene() {
    await run(async () => {
      const p = defaultPos(view.scenes.length);
      const r = await api<{ id: string }>(`${base}/scenes`, "POST", { name: `Sahne ${view.scenes.length + 1}`, description: "", nodeX: p.x, nodeY: p.y });
      setSelected(r.id);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={addScene} disabled={busy}><Plus size={14} /> Sahne ekle</Button>
        <p className="text-xs text-text-faint">Kutuları sürükleyerek yerleştir, tıklayarak düzenle; sağdaki <span className="text-gold">●</span> tutamaçtan başka bir sahneye sürükleyerek bağla. Oklar: <span className="text-gold-dim">geçiş</span> · <span className="text-emerald">başarı/zafer</span> · <span className="text-ember">başarısızlık</span> · <span className="text-arcane">koşullu olay</span></p>
        {!view.locations.length && <span className="ml-auto flex items-center gap-1 text-xs text-text-faint"><Globe2 size={12} /> Dünya bağlı değil</span>}
      </div>
      <ErrorBox error={error} />
      <SceneGraph
        scenes={graph}
        selected={selected}
        onSelect={setSelected}
        onMove={(id, x, y) => run(() => api(`${base}/scenes/${id}`, "PATCH", { nodeX: x, nodeY: y }), false)}
        onConnect={(from, to) => setPending({ from, to, label: `Git: ${nameOf(to)}`.slice(0, 120) })}
      />
      {pending && (
        <form
          className="flex flex-wrap items-end gap-2 rounded-lg border border-gold-dim/60 bg-surface-2 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            connect();
          }}
        >
          <Field label={`Yeni seçenek: “${nameOf(pending.from)}” → “${nameOf(pending.to)}”`} className="min-w-64 flex-1">
            <Input autoFocus value={pending.label} maxLength={120} onChange={(e) => setPending({ ...pending, label: e.target.value })} aria-label="Seçenek metni" />
          </Field>
          <Button type="submit" disabled={busy || !pending.label.trim()}>Bağla</Button>
          <Button type="button" variant="ghost" onClick={() => setPending(null)}>Vazgeç</Button>
        </form>
      )}
      {scene && !scene.endingKind && <QuickBranch campaignId={view.campaign.id} scene={scene} />}
      {scene && <div className="rounded-lg border border-line p-4"><SceneEditor key={`${scene.id}-${view.campaign.updatedAt}`} view={view} scene={scene} ctx={ctx} onDeleted={() => setSelected(null)} /></div>}
    </div>
  );
}

/** Hızlı karar (A/B/C/D): seçili sahneden yeni sahnelere dallanan seçimler — motor/servis üzerinden, AI'sız. */
function QuickBranch({ campaignId, scene }: { campaignId: string; scene: StudioView["scenes"][number] }) {
  const { busy, error, run } = useRun();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState([{ label: "", sceneName: "" }, { label: "", sceneName: "" }]);
  const letters = "ABCD";
  const ok = rows.every((r) => r.label.trim() && r.sceneName.trim());
  if (!open) return <Button variant="ghost" className="h-8 text-xs" onClick={() => setOpen(true)}><Network size={13} /> “{scene.name}” için hızlı karar (A/B/C/D)</Button>;
  return (
    <form className="space-y-2 rounded-lg border border-gold/40 p-3" onSubmit={(e) => {
      e.preventDefault();
      run(async () => { await api(`/api/studio/campaigns/${campaignId}/branch`, "POST", { sceneId: scene.id, options: rows }); setOpen(false); setRows([{ label: "", sceneName: "" }, { label: "", sceneName: "" }]); });
    }}>
      <p className="text-sm text-parchment">“{scene.name}” sahnesinde bir karar: her seçenek yeni bir sahneye bağlanır. Sahneleri sonra doldur ya da Atölye'den AI ile yazdır.</p>
      {rows.map((r, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <span className="w-5 font-display text-gold">{letters[i]}</span>
          <Input className="h-8 min-w-40 flex-1 py-1 text-sm" value={r.label} maxLength={120} placeholder="Seçenek metni (ör. Köprüyü yak)" onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} aria-label={`Seçenek ${letters[i]}`} />
          <Input className="h-8 w-48 py-1 text-sm" value={r.sceneName} maxLength={80} placeholder="Yeni sahne adı" onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, sceneName: e.target.value } : x)))} aria-label={`Seçenek ${letters[i]} sahnesi`} />
          {rows.length > 2 && <button type="button" className="text-text-faint hover:text-danger" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label="Seçeneği çıkar"><Trash2 size={14} /></button>}
        </div>
      ))}
      <ErrorBox error={error} />
      <div className="flex gap-2">
        {rows.length < 4 && <Button type="button" variant="ghost" className="h-8 text-xs" onClick={() => setRows([...rows, { label: "", sceneName: "" }])}><Plus size={12} /> Seçenek</Button>}
        <Button type="button" variant="ghost" className="ml-auto h-8 text-xs" onClick={() => setOpen(false)}>Vazgeç</Button>
        <Button type="submit" className="h-8 text-xs" disabled={busy || !ok}>Dalları oluştur</Button>
      </div>
    </form>
  );
}

// ─────────────────────────────── oturumlar ───────────────────────────────

function SessionsTab({ view }: { view: StudioView }) {
  if (!view.sessions.length) return <p className="text-text-muted">Bu kampanyayla henüz oynanmış bir macera yok. “Oyna / test et” ile başlat; sonra buradan Canlı DM paneline geç.</p>;
  return (
    <ul className="space-y-2">
      {view.sessions.map((s) => (
        <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-md border border-line p-3">
          <div>
            <p className="text-parchment">{s.title}</p>
            <p className="text-xs text-text-faint">{s.character?.name ?? "—"} · {s.mode === "gamebook" ? "Hazır macera" : "AI DM"} · {new Date(s.lastPlayedAt).toLocaleString("tr-TR")}</p>
          </div>
          <Badge tone={s.status === "active" ? "emerald" : "default"}>{s.status === "active" ? "Sürüyor" : "Bitti"}</Badge>
          <div className="ml-auto flex gap-2">
            <ButtonLink href={`/adventure/${s.id}`} variant="ghost">Oyuncu görünümü</ButtonLink>
            <ButtonLink href={`/studio/live/${s.id}`}><Radio size={14} /> Canlı DM</ButtonLink>
          </div>
        </li>
      ))}
    </ul>
  );
}
