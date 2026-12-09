"use client";
// NPC Yöneticisi, Görev Yöneticisi ve Karşılaşma Oluşturucu.
import { useState } from "react";
import { Plus, Save, Skull, Trash2, UserRound, ScrollText, Swords } from "lucide-react";
import { Badge, Button, Field, Input, Select, Textarea, cx } from "@/components/ui";
import { ENCOUNTER_DIFFICULTY_LABELS, encounterDifficulty, formatCr, type MonsterLookup } from "@/engine/encounter";
import { ATTITUDE_LABELS, ATTITUDES } from "@/engine/npc";
import { api, ErrorBox, useRun } from "./shared";
import type { StudioView } from "./types";

function ListShell<T extends { id: string; name: string }>({ items, selected, onSelect, onNew, icon, empty, badge }: {
  items: T[]; selected: string | null; onSelect: (id: string) => void; onNew: () => void; icon: React.ReactNode; empty: string; badge?: (t: T) => React.ReactNode;
}) {
  return (
    <aside className="space-y-2">
      <Button variant="secondary" className="w-full" onClick={onNew}><Plus size={14} /> Yeni</Button>
      {items.length === 0 && <p className="text-sm text-text-faint">{empty}</p>}
      <ul className="space-y-1">
        {items.map((it) => (
          <li key={it.id}>
            <button type="button" onClick={() => onSelect(it.id)} className={cx("flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm", it.id === selected ? "border-gold bg-gold/10 text-parchment" : "border-transparent text-text-muted hover:border-line hover:text-parchment")}>
              <span className="text-text-faint">{icon}</span>
              <span className="truncate">{it.name}</span>
              <span className="ml-auto">{badge?.(it)}</span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}

const nul = (s: string) => s.trim() || null;

// ─────────────────────────────── NPC ───────────────────────────────

const NPC_FIELDS = [
  ["species", "Tür", 60], ["age", "Yaş", 40], ["occupation", "Meslek", 80], ["appearance", "Görünüş", 1000], ["personality", "Kişilik", 1000], ["speechStyle", "Konuşma tarzı", 500], ["dialogue", "Örnek replikler", 3000],
  ["motivation", "Motivasyon", 1000], ["goal", "Hedef", 1000], ["fear", "Korku", 500], ["backstory", "Geçmiş", 3000], ["knowledge", "Bildiği bilgiler", 2000],
  ["secrets", "Sırları (DM)", 2000], ["inventoryNotes", "Envanter", 1000], ["attitudeNotes", "Oyuncuyla ilişkisi", 1000],
] as const;
type NpcKey = (typeof NPC_FIELDS)[number][0];

export function NpcManager({ view }: { view: StudioView }) {
  const [selected, setSelected] = useState<string | null>(view.npcs[0]?.id ?? null);
  const { busy, error, run } = useRun();
  const base = `/api/studio/campaigns/${view.campaign.id}/npcs`;
  const npc = view.npcs.find((n) => n.id === selected);
  return (
    <div className="grid gap-5 md:grid-cols-[220px_1fr]">
      <ListShell items={view.npcs} selected={selected} onSelect={setSelected} icon={<UserRound size={14} />} empty="Henüz NPC yok."
        badge={(n) => !n.isAlive && <Skull size={12} className="text-bordo" />}
        onNew={() => run(async () => { const r = await api<{ id: string }>(base, "POST", { name: "Yeni NPC" }); setSelected(r.id); })} />
      <div>
        <ErrorBox error={error} />
        {npc ? <NpcForm key={npc.id} npc={npc} view={view} busy={busy} run={run} base={base} onDeleted={() => setSelected(null)} /> : <p className="text-text-faint">Bir NPC seç ya da yenisini oluştur.</p>}
      </div>
    </div>
  );
}

function NpcForm({ npc, view, busy, run, base, onDeleted }: { npc: StudioView["npcs"][number]; view: StudioView; busy: boolean; run: ReturnType<typeof useRun>["run"]; base: string; onDeleted: () => void }) {
  const [f, setF] = useState<Record<NpcKey, string> & { name: string; defaultAttitude: string; locationId: string; isAlive: boolean }>({
    name: npc.name, defaultAttitude: npc.defaultAttitude, locationId: npc.locationId ?? "", isAlive: npc.isAlive,
    ...(Object.fromEntries(NPC_FIELDS.map(([k]) => [k, (npc[k] as string | null) ?? ""])) as Record<NpcKey, string>),
  });
  const quests = view.quests.filter((q) => q.giverNpcId === npc.id);
  const scenes = view.scenes.filter((s) => s.npcs.some((x) => x.npcId === npc.id));
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => api(`${base}/${npc.id}`, "PATCH", { name: f.name, defaultAttitude: f.defaultAttitude, locationId: f.locationId || null, isAlive: f.isAlive, ...Object.fromEntries(NPC_FIELDS.map(([k]) => [k, nul(f[k])])) })); }}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Ad (kimlik)" className="sm:col-span-2"><Input value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Varsayılan tutum"><Select value={f.defaultAttitude} onChange={(e) => setF({ ...f, defaultAttitude: e.target.value })}>{ATTITUDES.map((a) => <option key={a} value={a}>{ATTITUDE_LABELS[a]}</option>)}</Select></Field>
        <Field label="Konum"><Select value={f.locationId} onChange={(e) => setF({ ...f, locationId: e.target.value })} disabled={!view.locations.length}><option value="">—</option>{view.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-text-muted"><input type="checkbox" checked={f.isAlive} onChange={(e) => setF({ ...f, isAlive: e.target.checked })} /> Hayatta</label>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {NPC_FIELDS.map(([k, label, max]) => (
          <Field key={k} label={label} hint={k === "secrets" ? "Oyuncuya gönderilmez" : undefined}>
            {max <= 80 ? <Input value={f[k]} maxLength={max} onChange={(e) => setF({ ...f, [k]: e.target.value })} /> : <Textarea rows={2} value={f[k]} maxLength={max} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}
          </Field>
        ))}
      </div>
      <p className="text-xs text-text-faint">
        İlişkili görevler: {quests.map((q) => q.name).join(", ") || "—"} · Sahneler: {scenes.map((s) => s.name).join(", ") || "—"}.
        Oyunda tutum, seçimlerdeki “NPC tutumu” etkileri, AI DM ve Canlı DM ile değişir.
      </p>
      <div className="flex justify-between">
        <Button type="button" variant="ghost" disabled={busy} onClick={() => confirm(`${npc.name} silinsin mi?`) && run(async () => { await api(`${base}/${npc.id}`, "DELETE"); onDeleted(); })}><Trash2 size={14} /> Sil</Button>
        <Button type="submit" disabled={busy}><Save size={14} /> Kaydet</Button>
      </div>
    </form>
  );
}

// ─────────────────────────────── görev ───────────────────────────────

export function QuestManager({ view }: { view: StudioView }) {
  const [selected, setSelected] = useState<string | null>(view.quests[0]?.id ?? null);
  const { busy, error, run } = useRun();
  const base = `/api/studio/campaigns/${view.campaign.id}/quests`;
  const quest = view.quests.find((q) => q.id === selected);
  return (
    <div className="grid gap-5 md:grid-cols-[220px_1fr]">
      <ListShell items={view.quests} selected={selected} onSelect={setSelected} icon={<ScrollText size={14} />} empty="Henüz görev yok."
        badge={(q) => <Badge tone={q.kind === "main" ? "gold" : q.kind === "personal" ? "arcane" : "default"}>{q.kind === "main" ? "Ana" : q.kind === "personal" ? "Kişisel" : "Yan"}</Badge>}
        onNew={() => run(async () => { const r = await api<{ id: string }>(base, "POST", { name: "Yeni görev", kind: "side", objectives: [{ description: "İlk hedef" }] }); setSelected(r.id); })} />
      <div>
        <ErrorBox error={error} />
        {quest ? <QuestForm key={quest.id} quest={quest} view={view} busy={busy} run={run} base={base} onDeleted={() => setSelected(null)} /> : <p className="text-text-faint">Bir görev seç ya da yenisini oluştur.</p>}
      </div>
    </div>
  );
}

function QuestForm({ quest, view, busy, run, base, onDeleted }: { quest: StudioView["quests"][number]; view: StudioView; busy: boolean; run: ReturnType<typeof useRun>["run"]; base: string; onDeleted: () => void }) {
  const [f, setF] = useState({ name: quest.name, summary: quest.summary ?? "", description: quest.description ?? "", kind: quest.kind, xpReward: quest.xpReward, giverNpcId: quest.giverNpcId ?? "", parentQuestId: quest.parentQuestId ?? "", isHidden: quest.isHidden });
  const [objectives, setObjectives] = useState(quest.objectives.map((o) => ({ id: o.id as string | undefined, description: o.description, isOptional: o.isOptional, isHidden: o.isHidden })));
  const next = view.quests.filter((q) => q.parentQuestId === quest.id);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => api(`${base}/${quest.id}`, "PATCH", { ...f, summary: nul(f.summary), description: nul(f.description), giverNpcId: f.giverNpcId || null, parentQuestId: f.parentQuestId || null, objectives })); }}>
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Görev adı" className="sm:col-span-2"><Input value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Tür"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="main">Ana görev</option><option value="side">Yan görev</option><option value="personal">Kişisel</option></Select></Field>
        <Field label="XP ödülü" hint="0–150"><Input type="number" min={0} max={150} value={f.xpReward} onChange={(e) => setF({ ...f, xpReward: Number(e.target.value) })} /></Field>
        <Field label="Görevi veren NPC" className="sm:col-span-2"><Select value={f.giverNpcId} onChange={(e) => setF({ ...f, giverNpcId: e.target.value })}><option value="">—</option>{view.npcs.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</Select></Field>
        <Field label="Önceki görev (zincir)" className="sm:col-span-2"><Select value={f.parentQuestId} onChange={(e) => setF({ ...f, parentQuestId: e.target.value })}><option value="">—</option>{view.quests.filter((q) => q.id !== quest.id).map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}</Select></Field>
        <Field label="Oyuncuya görünen özet" className="sm:col-span-4"><Input value={f.summary} maxLength={500} onChange={(e) => setF({ ...f, summary: e.target.value })} /></Field>
        <Field label="DM açıklaması" className="sm:col-span-4"><Textarea rows={3} value={f.description} maxLength={3000} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      </div>
      <div className="space-y-2">
        <p className="font-display text-parchment">Hedefler</p>
        {objectives.map((o, i) => (
          <div key={o.id ?? `n${i}`} className="flex flex-wrap items-center gap-2">
            <span className="w-5 text-right text-xs text-text-faint">{i + 1}.</span>
            <Input className="min-w-60 flex-1" value={o.description} maxLength={300} onChange={(e) => setObjectives((os) => os.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} aria-label={`Hedef ${i + 1}`} />
            <label className="flex items-center gap-1 text-xs text-text-muted"><input type="checkbox" checked={o.isOptional} onChange={(e) => setObjectives((os) => os.map((x, j) => (j === i ? { ...x, isOptional: e.target.checked } : x)))} /> isteğe bağlı</label>
            <label className="flex items-center gap-1 text-xs text-text-muted"><input type="checkbox" checked={o.isHidden} onChange={(e) => setObjectives((os) => os.map((x, j) => (j === i ? { ...x, isHidden: e.target.checked } : x)))} /> gizli</label>
            <button type="button" className="text-text-faint hover:text-danger" onClick={() => setObjectives((os) => os.filter((_, j) => j !== i))} aria-label="Hedefi sil"><Trash2 size={14} /></button>
          </div>
        ))}
        {objectives.length < 12 && <Button type="button" variant="ghost" className="h-8 text-xs" onClick={() => setObjectives((os) => [...os, { id: undefined, description: "Yeni hedef", isOptional: false, isHidden: false }])}><Plus size={12} /> Hedef ekle</Button>}
      </div>
      <p className="text-xs text-text-faint">
        Devam görevleri: {next.map((q) => q.name).join(", ") || "—"}. Görevler seçimlerdeki “Görev durumu / Görev hedefi” etkileriyle, AI DM tarafından ya da Canlı DM panelinden ilerler; tamamlanınca XP ödülü motor tarafından verilir.
      </p>
      <div className="flex justify-between">
        <Button type="button" variant="ghost" disabled={busy} onClick={() => confirm(`"${quest.name}" silinsin mi?`) && run(async () => { await api(`${base}/${quest.id}`, "DELETE"); onDeleted(); })}><Trash2 size={14} /> Sil</Button>
        <Button type="submit" disabled={busy}><Save size={14} /> Kaydet</Button>
      </div>
    </form>
  );
}

// ─────────────────────────────── karşılaşma ───────────────────────────────

export function EncounterBuilder({ view }: { view: StudioView }) {
  const [selected, setSelected] = useState<string | null>(view.encounters[0]?.id ?? null);
  const { busy, error, run } = useRun();
  const base = `/api/studio/campaigns/${view.campaign.id}/encounters`;
  const enc = view.encounters.find((e) => e.id === selected);
  return (
    <div className="grid gap-5 md:grid-cols-[220px_1fr]">
      <ListShell items={view.encounters} selected={selected} onSelect={setSelected} icon={<Swords size={14} />} empty="Henüz karşılaşma yok."
        onNew={() => run(async () => { const r = await api<{ id: string }>(base, "POST", { name: "Yeni karşılaşma", monsters: [{ key: view.monsters[0].key, count: 1 }] }); setSelected(r.id); })} />
      <div>
        <ErrorBox error={error} />
        {enc ? <EncounterForm key={enc.id} enc={enc} view={view} busy={busy} run={run} base={base} onDeleted={() => setSelected(null)} /> : <p className="text-text-faint">Bir karşılaşma seç ya da yenisini oluştur.</p>}
      </div>
    </div>
  );
}

function EncounterForm({ enc, view, busy, run, base, onDeleted }: { enc: StudioView["encounters"][number]; view: StudioView; busy: boolean; run: ReturnType<typeof useRun>["run"]; base: string; onDeleted: () => void }) {
  const [f, setF] = useState({ name: enc.name, description: enc.description ?? "", sceneId: enc.sceneId ?? "" });
  const [monsters, setMonsters] = useState(enc.monsters.map((m) => ({ key: m.monster.key ?? view.monsters[0].key, count: m.count })));
  const [partyLevel, setPartyLevel] = useState(view.campaign.recommendedLevel);
  const lookup = Object.fromEntries(view.monsters.map((m) => [m.key, m])) as unknown as MonsterLookup;
  const diff = encounterDifficulty(monsters, partyLevel, 1, lookup);
  const tone = diff.rating === "deadly" ? "bordo" : diff.rating === "high" ? "ember" : diff.rating === "moderate" ? "gold" : "emerald";
  const usedBy = view.scenes.filter((s) => s.choices.some((c) => c.encounterId === enc.id));
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => api(`${base}/${enc.id}`, "PATCH", { name: f.name, description: nul(f.description), sceneId: f.sceneId || null, monsters })); }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Karşılaşma adı"><Input value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Sahne (isteğe bağlı)"><Select value={f.sceneId} onChange={(e) => setF({ ...f, sceneId: e.target.value })}><option value="">—</option>{view.scenes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <Field label="Açıklama (savaş başında okunur)" className="sm:col-span-2"><Textarea rows={2} value={f.description} maxLength={2000} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      </div>
      <div className="space-y-2">
        <p className="font-display text-parchment">Canavarlar <span className="text-xs text-text-faint">(SRD + Bestiary'deki kendi canavarların)</span></p>
        {monsters.map((m, i) => {
          const def = view.monsters.find((x) => x.key === m.key);
          return (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <Select className="w-64" value={m.key} onChange={(e) => setMonsters((ms) => ms.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)))} aria-label="Canavar">
                {view.monsters.map((x) => <option key={x.key} value={x.key}>{x.homebrew ? "★ " : ""}{x.name} (KD {formatCr(x.cr)}, {x.xp} XP)</option>)}
              </Select>
              <Input className="w-20" type="number" min={1} max={6} value={m.count} onChange={(e) => setMonsters((ms) => ms.map((x, j) => (j === i ? { ...x, count: Number(e.target.value) } : x)))} aria-label="Adet" />
              {def?.homebrew && <span className="text-xs text-gold-dim">kendi canavarın</span>}
              <button type="button" disabled={monsters.length <= 1} className="text-text-faint hover:text-danger disabled:opacity-30" onClick={() => setMonsters((ms) => ms.filter((_, j) => j !== i))} aria-label="Canavarı çıkar"><Trash2 size={14} /></button>
            </div>
          );
        })}
        {monsters.length < 6 && <Button type="button" variant="ghost" className="h-8 text-xs" onClick={() => setMonsters((ms) => [...ms, { key: view.monsters[0].key, count: 1 }])}><Plus size={12} /> Canavar ekle</Button>}
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-md border border-line p-3 text-sm">
        <span className="text-text-muted">Zorluk (solo, seviye</span>
        <Input className="h-8 w-16 py-1" type="number" min={1} max={20} value={partyLevel} onChange={(e) => setPartyLevel(Number(e.target.value) || 1)} aria-label="Kahraman seviyesi" />
        <span className="text-text-muted">):</span>
        <Badge tone={tone}>{ENCOUNTER_DIFFICULTY_LABELS[diff.rating]}</Badge>
        <span className="text-xs text-text-faint">{diff.xp} XP · bütçe düşük {diff.budget.low} / orta {diff.budget.moderate} / yüksek {diff.budget.high}</span>
      </div>
      <p className="text-xs text-text-faint">Kullanıldığı seçimler: {usedBy.map((s) => s.name).join(", ") || "—"}. Canlı DM panelinden de doğrudan başlatılabilir.</p>
      <div className="flex justify-between">
        <Button type="button" variant="ghost" disabled={busy} onClick={() => confirm(`"${enc.name}" silinsin mi?`) && run(async () => { await api(`${base}/${enc.id}`, "DELETE"); onDeleted(); })}><Trash2 size={14} /> Sil</Button>
        <Button type="submit" disabled={busy}><Save size={14} /> Kaydet</Button>
      </div>
    </form>
  );
}
