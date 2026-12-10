"use client";
// Sahne düzenleyici: atmosfer, mekân, NPC'ler, nesneler (gizli/etkileşimli), giriş etkileri, koşullu olaylar,
// oyuncu seçenekleri ve sonuçları (sahne geçişleri), DM notları ve oyuncudan gizli bilgi.
import { SketchPicker } from "@/components/sketch/SketchPicker";
import { SCENE_SKETCHES, type SceneSketchKey } from "@/content/sketches";
import { useState } from "react";
import { ChevronDown, ChevronUp, EyeOff, Plus, Save, Star, Trash2 } from "lucide-react";
import { Badge, Button, Field, Input, Select, Textarea, cx } from "@/components/ui";
import { ABILITIES, ABILITY_INFO, SKILLS, SKILL_KEYS } from "@/content/srd/core";
import {
  LIGHT_LABELS, LIGHTINGS, LOCATION_KIND_LABELS, LOCATION_KINDS, MOOD_LABELS, MOODS, SOUND_PROFILES, TEMPERATURE_LABELS, TEMPERATURES,
  TIME_LABELS, TIMES, VISIBILITIES, VISIBILITY_LABELS, WEATHER_LABELS, WEATHERS,
} from "@/engine/atmosphere";
import type { Effect, Requirement, Trigger } from "@/engine/gamebook";
import { api, CATALOG_ITEMS, EffectsEditor, ErrorBox, RequirementEditor, useRun, type EffectCtx } from "./shared";
import type { StudioView } from "./types";

type DbScene = StudioView["scenes"][number];
type OutcomeKind = "default" | "success" | "failure" | "victory" | "defeat" | "flee";
type OutcomeForm = { text: string; effects: Effect[]; toSceneId: string };
type ChoiceForm = {
  id?: string; label: string; hint: string; kind: "plain" | "check" | "combat"; once: boolean; requires: Requirement | null;
  checkKind: "check" | "save"; skill: string; ability: string; dc: number; encounterId: string; outcomes: Partial<Record<OutcomeKind, OutcomeForm>>;
};
type ObjectForm = { id?: string; name: string; description: string; itemKey: string; isHidden: boolean; isInteractive: boolean; discoveryDc: number; discoverySkill: string; onInteract: Effect[] };

const OUTCOME_KINDS: Record<ChoiceForm["kind"], { kind: OutcomeKind; label: string; required: boolean }[]> = {
  plain: [{ kind: "default", label: "Sonuç", required: true }],
  check: [{ kind: "success", label: "Başarı", required: true }, { kind: "failure", label: "Başarısızlık", required: true }],
  combat: [{ kind: "victory", label: "Zafer", required: true }, { kind: "defeat", label: "Yenilgi (boşsa macera biter)", required: false }, { kind: "flee", label: "Kaçış (boşsa kaçılamaz)", required: false }],
};

const asEffects = (v: unknown): Effect[] => (Array.isArray(v) ? (v as Effect[]) : []);
const emptyOutcome = (): OutcomeForm => ({ text: "", effects: [], toSceneId: "" });

function toChoiceForm(c: DbScene["choices"][number]): ChoiceForm {
  return {
    id: c.id, label: c.label, hint: c.hint ?? "", kind: c.kind as ChoiceForm["kind"], once: c.once, requires: (c.requires as Requirement | null) ?? null,
    checkKind: (c.checkKind as "check" | "save") ?? "check", skill: c.skill ?? "", ability: c.ability ?? "", dc: c.dc ?? 12, encounterId: c.encounterId ?? "",
    outcomes: Object.fromEntries(c.outcomes.map((o) => [o.kind, { text: o.text ?? "", effects: asEffects(o.effects), toSceneId: o.toSceneId ?? "" }])),
  };
}

function outcomePayload(o: OutcomeForm | undefined) {
  if (!o) return undefined;
  return { text: o.text.trim() || null, effects: o.effects, toSceneId: o.toSceneId || null };
}

export function SceneEditor({ view, scene, ctx, onDeleted }: { view: StudioView; scene: DbScene; ctx: EffectCtx; onDeleted: () => void }) {
  const { busy, error, run } = useRun();
  const base = `/api/studio/campaigns/${view.campaign.id}`;
  const [f, setF] = useState({
    name: scene.name, description: scene.description, locationId: scene.locationId ?? "", isStart: scene.isStart,
    mood: scene.mood ?? "calm", lightLevel: scene.lightLevel ?? "dim", timeOfDay: scene.timeOfDay ?? "noon", weather: scene.weather ?? "", temperature: scene.temperature ?? "",
    visibility: scene.visibility ?? "", environmentType: scene.environmentType ?? "", soundKey: scene.soundKey ?? "", sketchKey: scene.sketchKey ?? "", isCheckpoint: scene.isCheckpoint,
    possibleEvents: scene.possibleEvents ?? "", successConditions: scene.successConditions ?? "", failureConditions: scene.failureConditions ?? "",
    dmNotes: scene.dmNotes ?? "", hiddenInfo: scene.hiddenInfo ?? "", endingKind: scene.endingKind ?? "", endingTitle: scene.endingTitle ?? "",
  });
  const [npcIds, setNpcIds] = useState<string[]>(scene.npcs.map((n) => n.npcId));
  const [objects, setObjects] = useState<ObjectForm[]>(
    scene.objects.map((o) => ({ id: o.id, name: o.name, description: o.description ?? "", itemKey: o.item?.key ?? "", isHidden: o.isHidden, isInteractive: o.isInteractive, discoveryDc: o.discoveryDc ?? 12, discoverySkill: o.discoverySkill ?? "perception", onInteract: asEffects(o.onInteract) })),
  );
  const [onEnter, setOnEnter] = useState<Effect[]>(asEffects(scene.onEnter));
  const [triggers, setTriggers] = useState<Trigger[]>(Array.isArray(scene.triggers) ? (scene.triggers as unknown as Trigger[]) : []);
  const [choices, setChoices] = useState<ChoiceForm[]>(scene.choices.map(toChoiceForm));
  const [saved, setSaved] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    setSaved(false);
  };
  const otherScenes = view.scenes.filter((s) => s.id !== scene.id);
  const ending = !!f.endingKind;
  const n = (s: string) => s.trim() || null;

  async function save() {
    const ok = await run(async () => {
      await api(`${base}/scenes/${scene.id}`, "PATCH", {
        name: f.name, description: f.description, locationId: f.locationId || null, isStart: f.isStart || undefined,
        mood: f.mood, lightLevel: f.lightLevel, timeOfDay: f.timeOfDay, weather: f.weather || null, temperature: f.temperature || null, visibility: f.visibility || null,
        environmentType: f.environmentType || null, soundKey: f.soundKey || null, sketchKey: f.sketchKey || null, isCheckpoint: f.isCheckpoint,
        possibleEvents: n(f.possibleEvents), successConditions: n(f.successConditions), failureConditions: n(f.failureConditions), dmNotes: n(f.dmNotes), hiddenInfo: n(f.hiddenInfo),
        endingKind: f.endingKind || null, endingTitle: f.endingKind ? n(f.endingTitle) : null,
        npcIds,
        objects: objects.map((o) => ({
          ...(o.id ? { id: o.id } : {}), name: o.name, description: n(o.description), itemKey: o.itemKey || null, isHidden: o.isHidden, isInteractive: o.isInteractive,
          discoveryDc: o.isHidden ? o.discoveryDc : null, discoverySkill: o.isHidden ? o.discoverySkill : null, onInteract: o.isInteractive && o.onInteract.length ? o.onInteract : null,
        })),
        onEnter: onEnter.length ? onEnter : null,
        triggers: triggers.length ? triggers.map((t) => ({ ...t, text: t.text?.trim() || null, goto: t.goto || null })) : null,
      });
      await api(`${base}/scenes/${scene.id}/choices`, "PUT", {
        choices: ending ? [] : choices.map((c) => ({
          ...(c.id ? { id: c.id } : {}), label: c.label, hint: n(c.hint), kind: c.kind, once: c.once, requires: c.requires,
          ...(c.kind === "check" ? { checkKind: c.checkKind, skill: c.skill || null, ability: c.skill ? null : c.ability || null, dc: c.dc } : {}),
          ...(c.kind === "combat" ? { encounterId: c.encounterId || null } : {}),
          outcomes: Object.fromEntries(OUTCOME_KINDS[c.kind].map((k) => [k.kind, outcomePayload(c.outcomes[k.kind])]).filter(([, v]) => v)),
        })),
      });
      return true;
    });
    if (ok) setSaved(true);
  }

  const choiceSet = (i: number, patch: Partial<ChoiceForm>) => {
    setChoices((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)));
    setSaved(false);
  };
  const move = (i: number, d: -1 | 1) => setChoices((cs) => {
    const next = [...cs];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    return next;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-display text-xl text-parchment">{scene.name}</h3>
        {scene.isStart && <Badge tone="gold"><Star size={11} /> Başlangıç</Badge>}
        <div className="ml-auto flex gap-2">
          <Button variant="ghost" disabled={busy || view.scenes.length <= 1} onClick={() => confirm(`"${scene.name}" sahnesi silinsin mi? Bu sahneye giden geçişler boşa düşer.`) && run(async () => { await api(`${base}/scenes/${scene.id}`, "DELETE"); onDeleted(); })}>
            <Trash2 size={14} /> Sil
          </Button>
          <Button onClick={save} disabled={busy}><Save size={14} /> {busy ? "Kaydediliyor…" : saved ? "Kaydedildi" : "Kaydet"}</Button>
        </div>
      </div>
      <ErrorBox error={error} />

      <section className="grid gap-3 md:grid-cols-2">
        <Field label="Sahne adı"><Input value={f.name} maxLength={80} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Mekân (dünya haritası)" hint={view.locations.length ? undefined : "Kampanyaya dünya bağlarsan mekân seçebilirsin"}>
          <Select value={f.locationId} onChange={(e) => set("locationId", e.target.value)} disabled={!view.locations.length}>
            <option value="">—</option>
            {view.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </Select>
        </Field>
        <Field label="Açıklama (oyuncuya okunan metin)" className="md:col-span-2"><Textarea rows={5} maxLength={6000} value={f.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <label className="flex items-center gap-2 text-sm text-text-muted">
          <input type="checkbox" checked={f.isStart} onChange={(e) => set("isStart", e.target.checked)} /> Başlangıç sahnesi
        </label>
        <label className="flex items-center gap-2 text-sm text-text-muted" title="Oyuncu bu sahneye ilk girdiğinde ilerlemesi otomatik kaydedilir; yenilgide buradan devam edebilir.">
          <input type="checkbox" checked={f.isCheckpoint} disabled={ending} onChange={(e) => set("isCheckpoint", e.target.checked)} /> Kayıt noktası
        </label>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-text-muted">Bitiş sahnesi:</span>
          <Select className="h-8 w-32 py-1 text-xs" value={f.endingKind} onChange={(e) => set("endingKind", e.target.value)} aria-label="Bitiş türü">
            <option value="">hayır</option><option value="victory">Zafer</option><option value="defeat">Yenilgi</option><option value="neutral">Nötr</option>
          </Select>
          {ending && <Input className="h-8 w-48 py-1 text-xs" value={f.endingTitle} placeholder="Son başlığı" onChange={(e) => set("endingTitle", e.target.value)} />}
        </div>
      </section>

      <details className="rounded-md border border-line p-3" open>
        <summary className="cursor-pointer font-display text-parchment">Atmosfer</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Ruh hâli"><Select value={f.mood} onChange={(e) => set("mood", e.target.value)}>{MOODS.map((k) => <option key={k} value={k}>{MOOD_LABELS[k]}</option>)}</Select></Field>
          <Field label="Işık"><Select value={f.lightLevel} onChange={(e) => set("lightLevel", e.target.value)}>{LIGHTINGS.map((k) => <option key={k} value={k}>{LIGHT_LABELS[k]}</option>)}</Select></Field>
          <Field label="Günün saati"><Select value={f.timeOfDay} onChange={(e) => set("timeOfDay", e.target.value)}>{TIMES.map((k) => <option key={k} value={k}>{TIME_LABELS[k]}</option>)}</Select></Field>
          <Field label="Hava"><Select value={f.weather} onChange={(e) => set("weather", e.target.value)}><option value="">—</option>{WEATHERS.map((k) => <option key={k} value={k}>{WEATHER_LABELS[k]}</option>)}</Select></Field>
          <Field label="Sıcaklık"><Select value={f.temperature} onChange={(e) => set("temperature", e.target.value)}><option value="">—</option>{TEMPERATURES.map((k) => <option key={k} value={k}>{TEMPERATURE_LABELS[k]}</option>)}</Select></Field>
          <Field label="Görüş"><Select value={f.visibility} onChange={(e) => set("visibility", e.target.value)}><option value="">—</option>{VISIBILITIES.map((k) => <option key={k} value={k}>{VISIBILITY_LABELS[k]}</option>)}</Select></Field>
          <Field label="Ortam türü"><Select value={f.environmentType} onChange={(e) => set("environmentType", e.target.value)}><option value="">(mekândan)</option>{LOCATION_KINDS.map((k) => <option key={k} value={k}>{LOCATION_KIND_LABELS[k]}</option>)}</Select></Field>
          <Field label="Sesler"><Select value={f.soundKey} onChange={(e) => set("soundKey", e.target.value)}><option value="">(otomatik)</option>{Object.entries(SOUND_PROFILES).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}</Select></Field>
        </div>
      </details>

      <details className="rounded-md border border-line p-3" open={!!f.sketchKey}>
        <summary className="cursor-pointer text-sm text-gold">Sahne eskizi {f.sketchKey ? <span className="text-text-faint">· {SCENE_SKETCHES[f.sketchKey as SceneSketchKey]}</span> : <span className="text-text-faint">· yok</span>}</summary>
        <p className="mt-2 text-xs text-text-faint">Vurucu sahnelerde anlatımın yanında küçük bir kurşun kalem çizim gösterilir. Her sahneye koymak etkisini azaltır.</p>
        <SketchPicker value={f.sketchKey} onChange={(k) => set("sketchKey", k)} />
      </details>

      <details className="rounded-md border border-line p-3">
        <summary className="cursor-pointer font-display text-parchment">NPC'ler ve nesneler <span className="text-xs text-text-faint">({npcIds.length} NPC, {objects.length} nesne)</span></summary>
        <div className="mt-3 space-y-4">
          <div className="flex flex-wrap gap-2">
            {view.npcs.length === 0 && <p className="text-sm text-text-faint">Önce NPC sekmesinden NPC ekle.</p>}
            {view.npcs.map((npc) => (
              <label key={npc.id} className={cx("flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs", npcIds.includes(npc.id) ? "border-gold bg-gold/10 text-parchment" : "border-line text-text-muted")}>
                <input type="checkbox" className="sr-only" checked={npcIds.includes(npc.id)} onChange={(e) => setNpcIds((ids) => (e.target.checked ? [...ids, npc.id] : ids.filter((x) => x !== npc.id)))} />
                {npc.name}
              </label>
            ))}
          </div>
          {objects.map((o, i) => {
            const upd = (p: Partial<ObjectForm>) => setObjects((os) => os.map((x, j) => (j === i ? { ...x, ...p } : x)));
            return (
              <div key={o.id ?? `new-${i}`} className="space-y-2 rounded border border-line/70 p-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Input className="h-8 w-48 py-1 text-sm" value={o.name} placeholder="Nesne adı" onChange={(e) => upd({ name: e.target.value })} aria-label="Nesne adı" />
                  <Select className="h-8 w-44 py-1 text-xs" value={o.itemKey} onChange={(e) => upd({ itemKey: e.target.value })} aria-label="Verdiği eşya">
                    <option value="">eşya vermez</option>
                    {CATALOG_ITEMS.map((it) => <option key={it.key} value={it.key}>{it.name}</option>)}
                  </Select>
                  <label className="flex items-center gap-1 text-xs text-text-muted"><input type="checkbox" checked={o.isHidden} onChange={(e) => upd({ isHidden: e.target.checked })} /> <EyeOff size={12} /> Gizli</label>
                  <label className="flex items-center gap-1 text-xs text-text-muted"><input type="checkbox" checked={o.isInteractive} onChange={(e) => upd({ isInteractive: e.target.checked })} /> Etkileşimli</label>
                  {o.isHidden && (
                    <>
                      <Select className="h-8 w-36 py-1 text-xs" value={o.discoverySkill} onChange={(e) => upd({ discoverySkill: e.target.value })} aria-label="Bulma becerisi">
                        {SKILL_KEYS.map((k) => <option key={k} value={k}>{SKILLS[k].tr}</option>)}
                      </Select>
                      <Input className="h-8 w-16 py-1 text-xs" type="number" min={5} max={30} value={o.discoveryDc} onChange={(e) => upd({ discoveryDc: Number(e.target.value) })} aria-label="Bulma KS" />
                    </>
                  )}
                  <button type="button" className="ml-auto text-text-faint hover:text-danger" onClick={() => setObjects((os) => os.filter((_, j) => j !== i))} aria-label="Nesneyi sil"><Trash2 size={14} /></button>
                </div>
                <Input className="h-8 py-1 text-xs" value={o.description} placeholder="Açıklama (incelenince okunur)" onChange={(e) => upd({ description: e.target.value })} aria-label="Nesne açıklaması" />
                {o.isInteractive && (
                  <div className="pl-2">
                    <p className="mb-1 text-xs text-text-faint">İncelenince:</p>
                    <EffectsEditor value={o.onInteract} onChange={(v) => upd({ onInteract: v })} ctx={ctx} />
                  </div>
                )}
              </div>
            );
          })}
          <Button type="button" variant="ghost" className="h-8 text-xs" onClick={() => setObjects((os) => [...os, { name: "Yeni nesne", description: "", itemKey: "", isHidden: false, isInteractive: true, discoveryDc: 12, discoverySkill: "perception", onInteract: [] }])}>
            <Plus size={12} /> Nesne ekle
          </Button>
          <p className="text-xs text-text-faint">Hazır macera modunda gizli nesneler tek bir “Etrafı dikkatle ara” kontrolüyle bulunur (bayrak <code>obj:…</code>); etkileşimli nesneler bir kez incelenebilir (bayrak <code>used:…</code>). Bu bayrakları koşullarda kullanabilirsin.</p>
        </div>
      </details>

      <details className="rounded-md border border-line p-3">
        <summary className="cursor-pointer font-display text-parchment">Giriş etkileri ve koşullu olaylar <span className="text-xs text-text-faint">({onEnter.length} etki, {triggers.length} olay)</span></summary>
        <div className="mt-3 space-y-4">
          <div>
            <p className="mb-1 text-sm text-text-muted">Sahneye ilk girişte</p>
            <EffectsEditor value={onEnter} onChange={setOnEnter} ctx={ctx} />
          </div>
          <div className="space-y-2">
            <p className="text-sm text-text-muted">Koşullu olaylar <span className="text-xs text-text-faint">— her girişte değerlendirilir, koşul sağlanınca bir kez tetiklenir (ör. “mektup bulunduysa → Sahne E”)</span></p>
            {triggers.map((t, i) => {
              const upd = (p: Partial<Trigger>) => setTriggers((ts) => ts.map((x, j) => (j === i ? { ...x, ...p } : x)));
              return (
                <div key={t.id} className="space-y-2 rounded border border-arcane/30 p-2">
                  <div className="flex items-center gap-2">
                    <Badge tone="arcane">Olay {t.id}</Badge>
                    <button type="button" className="ml-auto text-text-faint hover:text-danger" onClick={() => setTriggers((ts) => ts.filter((_, j) => j !== i))} aria-label="Olayı sil"><Trash2 size={14} /></button>
                  </div>
                  <RequirementEditor value={t.requires} onChange={(v) => upd({ requires: v ?? undefined })} ctx={ctx} />
                  <Textarea rows={2} value={t.text ?? ""} placeholder="Olay metni (oyuncuya okunur)" onChange={(e) => upd({ text: e.target.value })} />
                  <EffectsEditor value={t.effects ?? []} onChange={(v) => upd({ effects: v })} ctx={ctx} />
                  <div className="flex items-center gap-2 text-xs text-text-muted">
                    Sonra geç:
                    <Select className="h-8 w-52 py-1 text-xs" value={t.goto ?? ""} onChange={(e) => upd({ goto: e.target.value || undefined })} aria-label="Olay geçişi">
                      <option value="">bu sahnede kal</option>
                      {otherScenes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </Select>
                  </div>
                </div>
              );
            })}
            <Button type="button" variant="ghost" className="h-8 text-xs" onClick={() => setTriggers((ts) => [...ts, { id: `t${Date.now().toString(36).slice(-5)}`, requires: undefined, text: "", effects: [] }])}>
              <Plus size={12} /> Koşullu olay ekle
            </Button>
          </div>
        </div>
      </details>

      {!ending && (
        <section className="space-y-3">
          <h4 className="font-display text-lg text-parchment">Oyuncu seçenekleri ve geçişler</h4>
          {choices.map((c, i) => (
            <div key={c.id ?? `n${i}`} className="space-y-2 rounded-md border border-line p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Input className="min-w-48 flex-1" value={c.label} maxLength={160} placeholder="Seçenek metni" onChange={(e) => choiceSet(i, { label: e.target.value })} aria-label="Seçenek metni" />
                <Select className="h-9 w-32" value={c.kind} onChange={(e) => choiceSet(i, { kind: e.target.value as ChoiceForm["kind"] })} aria-label="Seçenek türü">
                  <option value="plain">Düz</option><option value="check">Zar kontrolü</option><option value="combat">Savaş</option>
                </Select>
                <label className="flex items-center gap-1 text-xs text-text-muted"><input type="checkbox" checked={c.once} onChange={(e) => choiceSet(i, { once: e.target.checked })} /> bir kez</label>
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="text-text-faint hover:text-parchment disabled:opacity-30" aria-label="Yukarı"><ChevronUp size={16} /></button>
                <button type="button" disabled={i === choices.length - 1} onClick={() => move(i, 1)} className="text-text-faint hover:text-parchment disabled:opacity-30" aria-label="Aşağı"><ChevronDown size={16} /></button>
                <button type="button" className="text-text-faint hover:text-danger" onClick={() => setChoices((cs) => cs.filter((_, j) => j !== i))} aria-label="Seçeneği sil"><Trash2 size={14} /></button>
              </div>
              <RequirementEditor value={c.requires} onChange={(v) => choiceSet(i, { requires: v })} ctx={ctx} />
              {c.kind === "check" && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Select className="h-8 w-28 py-1 text-xs" value={c.checkKind} onChange={(e) => choiceSet(i, { checkKind: e.target.value as "check" | "save" })} aria-label="Kontrol türü">
                    <option value="check">Yetenek kontrolü</option><option value="save">Kurtarma</option>
                  </Select>
                  <Select className="h-8 w-36 py-1 text-xs" value={c.skill} onChange={(e) => choiceSet(i, { skill: e.target.value })} aria-label="Beceri">
                    <option value="">(beceri yok)</option>
                    {SKILL_KEYS.map((k) => <option key={k} value={k}>{SKILLS[k].tr}</option>)}
                  </Select>
                  {!c.skill && (
                    <Select className="h-8 w-28 py-1 text-xs" value={c.ability} onChange={(e) => choiceSet(i, { ability: e.target.value })} aria-label="Yetenek">
                      <option value="">yetenek seç</option>
                      {ABILITIES.map((k) => <option key={k} value={k}>{ABILITY_INFO[k].tr}</option>)}
                    </Select>
                  )}
                  <span className="text-text-muted">KS</span>
                  <Input className="h-8 w-16 py-1 text-xs" type="number" min={5} max={30} value={c.dc} onChange={(e) => choiceSet(i, { dc: Number(e.target.value) })} aria-label="KS" />
                  <Input className="h-8 w-36 py-1 text-xs" value={c.hint} placeholder="İpucu (isteğe bağlı)" maxLength={40} onChange={(e) => choiceSet(i, { hint: e.target.value })} />
                </div>
              )}
              {c.kind === "combat" && (
                <div className="flex items-center gap-2 text-xs">
                  <Select className="h-8 w-56 py-1 text-xs" value={c.encounterId} onChange={(e) => choiceSet(i, { encounterId: e.target.value })} aria-label="Karşılaşma">
                    <option value="">karşılaşma seç</option>
                    {view.encounters.map((enc) => <option key={enc.id} value={enc.id}>{enc.name}</option>)}
                  </Select>
                  {!view.encounters.length && <span className="text-text-faint">Önce Karşılaşmalar sekmesinden bir karşılaşma oluştur.</span>}
                </div>
              )}
              <div className="grid gap-2 lg:grid-cols-2">
                {OUTCOME_KINDS[c.kind].map((ok) => {
                  const o = c.outcomes[ok.kind];
                  const updO = (p: Partial<OutcomeForm>) => choiceSet(i, { outcomes: { ...c.outcomes, [ok.kind]: { ...(o ?? emptyOutcome()), ...p } } });
                  return (
                    <div key={ok.kind} className={cx("space-y-1.5 rounded border p-2", ok.kind === "failure" || ok.kind === "defeat" ? "border-ember/30" : ok.kind === "flee" ? "border-line" : "border-emerald/30")}>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-parchment">{ok.label}</span>
                        {!ok.required && o && <button type="button" className="ml-auto text-xs text-text-faint hover:text-danger" onClick={() => { const next = { ...c.outcomes }; delete next[ok.kind]; choiceSet(i, { outcomes: next }); }}>kaldır</button>}
                      </div>
                      {!ok.required && !o ? (
                        <Button type="button" variant="ghost" className="h-7 text-xs" onClick={() => updO({})}><Plus size={12} /> Ekle</Button>
                      ) : (
                        <>
                          <Textarea rows={2} value={o?.text ?? ""} placeholder="Sonuç metni" onChange={(e) => updO({ text: e.target.value })} />
                          <Select className="h-8 py-1 text-xs" value={o?.toSceneId ?? ""} onChange={(e) => updO({ toSceneId: e.target.value })} aria-label="Geçilecek sahne">
                            <option value="">bu sahnede kal</option>
                            {otherScenes.map((s) => <option key={s.id} value={s.id}>→ {s.name}</option>)}
                          </Select>
                          <EffectsEditor value={o?.effects ?? []} onChange={(v) => updO({ effects: v })} ctx={ctx} />
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {choices.length < 12 && (
            <Button type="button" variant="secondary" onClick={() => setChoices((cs) => [...cs, { label: "Yeni seçenek", hint: "", kind: "plain", once: false, requires: null, checkKind: "check", skill: "", ability: "", dc: 12, encounterId: "", outcomes: { default: emptyOutcome() } }])}>
              <Plus size={14} /> Seçenek ekle
            </Button>
          )}
        </section>
      )}

      <section className="grid gap-3 md:grid-cols-2">
        <Field label="Olası olaylar (DM)"><Textarea rows={3} value={f.possibleEvents} onChange={(e) => set("possibleEvents", e.target.value)} /></Field>
        <Field label="Başarı koşulları"><Textarea rows={3} value={f.successConditions} onChange={(e) => set("successConditions", e.target.value)} /></Field>
        <Field label="Başarısızlık koşulları"><Textarea rows={3} value={f.failureConditions} onChange={(e) => set("failureConditions", e.target.value)} /></Field>
        <Field label="DM notları" hint="Oyuncuya asla gönderilmez"><Textarea rows={3} value={f.dmNotes} onChange={(e) => set("dmNotes", e.target.value)} /></Field>
        <Field label="Oyuncudan gizli bilgi" hint="Oyuncuya asla gönderilmez" className="md:col-span-2"><Textarea rows={3} value={f.hiddenInfo} onChange={(e) => set("hiddenInfo", e.target.value)} /></Field>
      </section>
      <div className="flex justify-end"><Button onClick={save} disabled={busy}><Save size={14} /> {busy ? "Kaydediliyor…" : saved ? "Kaydedildi" : "Kaydet"}</Button></div>
    </div>
  );
}
