"use client";
// DM Stüdyosu ortak istemci parçaları: API çağrısı, etki (Effect) ve koşul (Requirement) düzenleyicileri.
// Etki/koşul biçimleri motordaki tiplerle aynıdır; sunucu zod ile yeniden doğrular.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button, Input, Select, cx } from "@/components/ui";
import { CONDITIONS } from "@/content/srd/core";
import { ARMOR, GEAR, WEAPONS } from "@/content/srd/equipment";
import type { Effect, Requirement } from "@/engine/gamebook";

export class StudioApiError extends Error {
  constructor(message: string, public details: string[] = []) {
    super(message);
  }
}

export async function api<T = unknown>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, { method, headers: body !== undefined ? { "Content-Type": "application/json" } : undefined, body: body !== undefined ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new StudioApiError(data.error ?? "İşlem başarısız", Array.isArray(data.details) ? data.details : []);
  return data as T;
}

/** İşlem + hata + yenileme yardımcısı */
export function useRun() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; details: string[] } | null>(null);
  async function run(fn: () => Promise<unknown>, refresh = true) {
    setBusy(true);
    setError(null);
    try {
      const r = await fn();
      if (refresh) router.refresh();
      return r;
    } catch (e) {
      setError({ message: (e as Error).message, details: e instanceof StudioApiError ? e.details : [] });
      return undefined;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, run };
}

export function ErrorBox({ error }: { error: { message: string; details: string[] } | null }) {
  if (!error) return null;
  return (
    <div role="alert" className="rounded-md border border-danger/50 bg-danger/10 p-3 text-sm text-danger">
      <p>{error.message}</p>
      {error.details.length > 0 && <ul className="mt-1 list-disc pl-5 text-xs">{error.details.slice(0, 8).map((d) => <li key={d}>{d}</li>)}</ul>}
    </div>
  );
}

export const CATALOG_ITEMS = [...WEAPONS, ...ARMOR, ...GEAR].map((i) => ({ key: i.key, name: i.name })).sort((a, b) => a.name.localeCompare(b.name, "tr"));

export interface EffectCtx {
  quests: { id: string; name: string; objectives: { id: string; description: string }[] }[];
  npcs: { id: string; name: string }[];
  places: { id: string; name: string }[];
  /** Kodeks: açılabilecek canavarlar ve ansiklopedi kayıtları */
  codex?: { ref: string; name: string }[];
  /** Hazır macera modunda kullanılabilecek bayrak önerileri (ör. nesne bulundu) */
  flags?: { key: string; label: string }[];
}

const EFFECT_LABELS: Record<Effect["type"], string> = {
  item: "Eşya ver", gold: "Altın", xp: "XP ver", damage: "Hasar", heal: "İyileştir", condition: "Durum", flag: "Bayrak kur",
  journal: "Günlük girdisi", rest: "Dinlenme", reveal: "Haritada aç", quest: "Görev durumu", objective: "Görev hedefi", attitude: "NPC tutumu", codex: "Kodeks aç",
};

function defaultEffect(type: Effect["type"], ctx: EffectCtx): Effect {
  switch (type) {
    case "item": return { type, key: CATALOG_ITEMS[0].key, qty: 1 };
    case "gold": return { type, amount: 10 };
    case "xp": return { type, amount: 50, reason: "Başarı" };
    case "damage": return { type, dice: "1d6", damageType: "bludgeoning", reason: "Tehlike" };
    case "heal": return { type, dice: "1d8", reason: "Dinç" };
    case "condition": return { type, condition: "poisoned", active: true };
    case "flag": return { type, flag: ctx.flags?.[0]?.key ?? "bayrak" };
    case "journal": return { type, title: "Not", category: "discovery", content: "…" };
    case "rest": return { type, kind: "short" };
    case "reveal": return { type, location: ctx.places[0]?.id ?? "", level: "discovered" };
    case "quest": return { type, quest: ctx.quests[0]?.id ?? "", status: "active" };
    case "objective": return { type, quest: ctx.quests[0]?.id ?? "", objective: ctx.quests[0]?.objectives[0]?.id ?? "" };
    case "attitude": return { type, npc: ctx.npcs[0]?.id ?? "", delta: 10 };
    case "codex": return { type, ref: ctx.codex?.[0]?.ref ?? "", level: "heard" };
  }
}

const sm = "h-8 py-1 text-xs";

export function EffectsEditor({ value, onChange, ctx, allowFlags = true }: { value: Effect[]; onChange: (v: Effect[]) => void; ctx: EffectCtx; allowFlags?: boolean }) {
  const set = (i: number, e: Effect) => onChange(value.map((x, j) => (j === i ? e : x)));
  const available: Record<Effect["type"], boolean> = {
    item: true, gold: true, xp: true, damage: true, heal: true, condition: true, journal: true, rest: true,
    flag: allowFlags, quest: ctx.quests.length > 0, objective: ctx.quests.some((q) => q.objectives.length > 0), attitude: ctx.npcs.length > 0, reveal: ctx.places.length > 0, codex: (ctx.codex?.length ?? 0) > 0,
  };
  const types = (Object.keys(EFFECT_LABELS) as Effect["type"][]).filter((t) => available[t]);
  return (
    <div className="space-y-1.5">
      {value.map((e, i) => (
        <div key={i} className="flex flex-wrap items-center gap-1.5 rounded border border-line/60 bg-surface/40 p-1.5">
          <Select className={cx(sm, "w-32")} value={e.type} onChange={(ev) => set(i, defaultEffect(ev.target.value as Effect["type"], ctx))} aria-label="Etki türü">
            {types.map((t) => <option key={t} value={t}>{EFFECT_LABELS[t]}</option>)}
          </Select>
          <EffectFields e={e} set={(n) => set(i, n)} ctx={ctx} />
          <button type="button" className="ml-auto text-text-faint hover:text-danger" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Etkiyi sil"><Trash2 size={14} /></button>
        </div>
      ))}
      {value.length < 12 && (
        <Button type="button" variant="ghost" className="h-7 px-2 text-xs" onClick={() => onChange([...value, defaultEffect("gold", ctx)])}>
          <Plus size={12} /> Etki ekle
        </Button>
      )}
    </div>
  );
}

function EffectFields({ e, set, ctx }: { e: Effect; set: (e: Effect) => void; ctx: EffectCtx }) {
  const num = (v: string) => (v === "" || v === "-" ? 0 : Number(v));
  switch (e.type) {
    case "item":
      return (
        <>
          <Select className={cx(sm, "w-44")} value={e.key} onChange={(ev) => set({ ...e, key: ev.target.value })} aria-label="Eşya">
            {CATALOG_ITEMS.map((i) => <option key={i.key} value={i.key}>{i.name}</option>)}
          </Select>
          <Input className={cx(sm, "w-16")} type="number" min={1} max={50} value={e.qty ?? 1} onChange={(ev) => set({ ...e, qty: num(ev.target.value) })} aria-label="Adet" />
        </>
      );
    case "gold":
      return <Input className={cx(sm, "w-24")} type="number" value={e.amount} onChange={(ev) => set({ ...e, amount: num(ev.target.value) })} aria-label="Altın (eksi: kayıp)" />;
    case "xp":
      return (
        <>
          <Input className={cx(sm, "w-20")} type="number" min={1} max={150} value={e.amount} onChange={(ev) => set({ ...e, amount: num(ev.target.value) })} aria-label="XP" />
          <Input className={cx(sm, "w-40")} value={e.reason} onChange={(ev) => set({ ...e, reason: ev.target.value })} placeholder="Gerekçe" />
        </>
      );
    case "damage":
    case "heal":
      return (
        <>
          <Input className={cx(sm, "w-20")} value={e.dice} onChange={(ev) => set({ ...e, dice: ev.target.value })} placeholder="1d6" aria-label="Zar" />
          {e.type === "damage" && <Input className={cx(sm, "w-28")} value={e.damageType} onChange={(ev) => set({ ...e, damageType: ev.target.value })} placeholder="Hasar türü" />}
          <Input className={cx(sm, "w-36")} value={e.reason} onChange={(ev) => set({ ...e, reason: ev.target.value })} placeholder="Gerekçe" />
        </>
      );
    case "condition":
      return (
        <>
          <Select className={cx(sm, "w-36")} value={e.condition} onChange={(ev) => set({ ...e, condition: ev.target.value })} aria-label="Durum">
            {Object.entries(CONDITIONS).map(([k, c]) => <option key={k} value={k}>{c.tr}</option>)}
          </Select>
          <Select className={cx(sm, "w-24")} value={e.active ? "1" : "0"} onChange={(ev) => set({ ...e, active: ev.target.value === "1" })} aria-label="Etkin">
            <option value="1">uygula</option><option value="0">kaldır</option>
          </Select>
        </>
      );
    case "flag":
      return (
        <>
          <Input className={cx(sm, "w-40")} list="studio-flags" value={e.flag} onChange={(ev) => set({ ...e, flag: ev.target.value.replace(/\s+/g, "-") })} placeholder="bayrak-adi" aria-label="Bayrak" />
          <FlagList ctx={ctx} />
        </>
      );
    case "codex":
      return (
        <>
          <Select className={cx(sm, "w-48")} value={e.ref} onChange={(ev) => set({ ...e, ref: ev.target.value })} aria-label="Kodeks kaydı">
            {(ctx.codex ?? []).map((c) => <option key={c.ref} value={c.ref}>{c.name}</option>)}
          </Select>
          <Select className={cx(sm, "w-36")} value={e.level} onChange={(ev) => set({ ...e, level: ev.target.value as "heard" })} aria-label="Bilgi düzeyi">
            <option value="heard">Duyulmuş</option><option value="partial">Kısmen biliniyor</option><option value="discovered">Keşfedilmiş</option>
          </Select>
        </>
      );
    case "journal":
      return (
        <>
          <Input className={cx(sm, "w-32")} value={e.title} onChange={(ev) => set({ ...e, title: ev.target.value })} placeholder="Başlık" />
          <Input className={cx(sm, "min-w-40 flex-1")} value={e.content} onChange={(ev) => set({ ...e, content: ev.target.value })} placeholder="Kahramanın ağzından…" />
        </>
      );
    case "rest":
      return (
        <Select className={cx(sm, "w-28")} value={e.kind} onChange={(ev) => set({ ...e, kind: ev.target.value as "short" | "long" })} aria-label="Dinlenme">
          <option value="short">Kısa</option><option value="long">Uzun</option>
        </Select>
      );
    case "reveal":
      return (
        <>
          <Select className={cx(sm, "w-40")} value={e.location} onChange={(ev) => set({ ...e, location: ev.target.value })} aria-label="Mekân">
            {ctx.places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
          <Select className={cx(sm, "w-28")} value={e.level} onChange={(ev) => set({ ...e, level: ev.target.value as "discovered" | "known" })} aria-label="Düzey">
            <option value="discovered">Keşfedildi</option><option value="known">Biliniyor</option>
          </Select>
        </>
      );
    case "quest":
      return (
        <>
          <Select className={cx(sm, "w-40")} value={e.quest} onChange={(ev) => set({ ...e, quest: ev.target.value })} aria-label="Görev">
            {ctx.quests.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
          </Select>
          <Select className={cx(sm, "w-28")} value={e.status} onChange={(ev) => set({ ...e, status: ev.target.value as "active" })} aria-label="Durum">
            <option value="active">Başlat</option><option value="completed">Tamamla</option><option value="failed">Başarısız</option>
          </Select>
        </>
      );
    case "objective": {
      const q = ctx.quests.find((x) => x.id === e.quest);
      return (
        <>
          <Select className={cx(sm, "w-36")} value={e.quest} onChange={(ev) => set({ ...e, quest: ev.target.value, objective: ctx.quests.find((x) => x.id === ev.target.value)?.objectives[0]?.id ?? "" })} aria-label="Görev">
            {ctx.quests.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </Select>
          <Select className={cx(sm, "w-44")} value={e.objective} onChange={(ev) => set({ ...e, objective: ev.target.value })} aria-label="Hedef">
            {(q?.objectives ?? []).map((o) => <option key={o.id} value={o.id}>{o.description}</option>)}
          </Select>
        </>
      );
    }
    case "attitude":
      return (
        <>
          <Select className={cx(sm, "w-36")} value={e.npc} onChange={(ev) => set({ ...e, npc: ev.target.value })} aria-label="NPC">
            {ctx.npcs.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
          </Select>
          <Input className={cx(sm, "w-20")} type="number" min={-100} max={100} value={e.delta} onChange={(ev) => set({ ...e, delta: num(ev.target.value) })} aria-label="Değişim" />
        </>
      );
  }
}

function FlagList({ ctx }: { ctx: EffectCtx }) {
  return <datalist id="studio-flags">{(ctx.flags ?? []).map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</datalist>;
}

/** Koşul: seçeneğin/olayın görünmesi için gereken durum. Boş = koşulsuz. */
export function RequirementEditor({ value, onChange, ctx }: { value: Requirement | null | undefined; onChange: (v: Requirement | null) => void; ctx: EffectCtx }) {
  const v = value ?? {};
  const upd = (patch: Partial<Requirement>) => {
    const next: Requirement = { ...v, ...patch };
    for (const k of Object.keys(next) as (keyof Requirement)[]) if (next[k] === undefined || next[k] === "") delete next[k];
    onChange(Object.keys(next).length ? next : null);
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className="text-text-faint">Koşul:</span>
      <Input className={cx(sm, "w-36")} list="studio-flags" value={v.flag ?? ""} onChange={(e) => upd({ flag: e.target.value.replace(/\s+/g, "-") || undefined })} placeholder="bayrak varsa" aria-label="Gereken bayrak" />
      <Input className={cx(sm, "w-36")} list="studio-flags" value={v.notFlag ?? ""} onChange={(e) => upd({ notFlag: e.target.value.replace(/\s+/g, "-") || undefined })} placeholder="bayrak yoksa" aria-label="Olmaması gereken bayrak" />
      <FlagList ctx={ctx} />
      <Select className={cx(sm, "w-36")} value={v.item ?? ""} onChange={(e) => upd({ item: e.target.value || undefined })} aria-label="Gereken eşya">
        <option value="">eşya gerekmez</option>
        {CATALOG_ITEMS.map((i) => <option key={i.key} value={i.key}>{i.name}</option>)}
      </Select>
      <Input className={cx(sm, "w-24")} type="number" min={0} value={v.minGold ?? ""} onChange={(e) => upd({ minGold: e.target.value ? Number(e.target.value) : undefined })} placeholder="min. altın" aria-label="En az altın" />
      {ctx.quests.length > 0 && (
        <>
          <Select className={cx(sm, "w-36")} value={v.quest?.id ?? ""} onChange={(e) => upd({ quest: e.target.value ? { id: e.target.value, status: v.quest?.status ?? "active" } : undefined })} aria-label="Görev koşulu">
            <option value="">görev koşulu yok</option>
            {ctx.quests.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
          </Select>
          {v.quest && (
            <Select className={cx(sm, "w-28")} value={v.quest.status} onChange={(e) => upd({ quest: { id: v.quest!.id, status: e.target.value as "active" } })} aria-label="Görev durumu">
              <option value="unknown">bilinmiyor</option><option value="active">aktif</option><option value="completed">tamamlandı</option><option value="failed">başarısız</option>
            </Select>
          )}
        </>
      )}
    </div>
  );
}
