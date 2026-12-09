"use client";
// DM'in kendi (homebrew) canavar editörü. Sunucu zod + motor doğrulamasıyla (CR/XP, saldırı zarları, puanlar) yeniden denetler.
import { useState } from "react";
import { Plus, Save, Trash2, X } from "lucide-react";
import { Button, Field, Input, Select, Textarea, cx } from "@/components/ui";
import { ABILITIES, ABILITY_INFO, CONDITIONS, DAMAGE_TYPES, SIZES, SKILLS } from "@/content/srd/core";
import type { MonsterDef } from "@/content/srd/monsters";
import { CR_VALUES, formatCr } from "@/engine/encounter";
import { api, ErrorBox, StudioApiError } from "@/components/studio/shared";

type Named = { name: string; description: string };
type ActionRow = Named & { attack?: { bonus: number; damage: string; damageType: string; reach?: string; range?: string } };
type Ability = (typeof ABILITIES)[number];

export function blankMonster(): MonsterDef {
  return {
    key: "", name: "", nameEn: "", type: "Canavar", size: "Medium", alignment: "Tarafsız", ac: 12, hp: 11, hitDice: "2d8+2", speed: { walk: 30 },
    str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, senses: "Pasif Algı 10", languages: "—", cr: 0.25, xp: 50,
    actions: [{ name: "Isırma", description: "Yakın Silah Saldırısı: +2, erim 5 ft. İsabet: 1d6 Delici hasar.", attack: { bonus: 2, damage: "1d6", damageType: "piercing", reach: "5 ft" } }],
    description: "", habitat: "", behavior: "",
  };
}

const sm = "h-8 py-1 text-xs";

function NamedList({ title, value, onChange, attacks = false, max = 10 }: { title: string; value: ActionRow[]; onChange: (v: ActionRow[]) => void; attacks?: boolean; max?: number }) {
  const set = (i: number, r: ActionRow) => onChange(value.map((x, j) => (j === i ? r : x)));
  return (
    <fieldset className="space-y-2">
      <legend className="font-display text-parchment">{title}</legend>
      {value.map((r, i) => (
        <div key={i} className="space-y-1.5 rounded border border-line/60 p-2">
          <div className="flex gap-2">
            <Input className={cx(sm, "flex-1")} value={r.name} maxLength={60} placeholder="Ad" onChange={(e) => set(i, { ...r, name: e.target.value })} aria-label={`${title} adı`} />
            <button type="button" className="text-text-faint hover:text-danger" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Çıkar"><Trash2 size={14} /></button>
          </div>
          <Textarea rows={2} className="text-sm" value={r.description} maxLength={1000} placeholder="Açıklama" onChange={(e) => set(i, { ...r, description: e.target.value })} aria-label={`${title} açıklaması`} />
          {attacks && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <label className="flex items-center gap-1"><input type="checkbox" checked={!!r.attack} onChange={(e) => set(i, { ...r, attack: e.target.checked ? { bonus: 3, damage: "1d6+1", damageType: "slashing", reach: "5 ft" } : undefined })} /> Saldırı (motorda çözülür)</label>
              {r.attack && (
                <>
                  <Input className={cx(sm, "w-16")} type="number" value={r.attack.bonus} onChange={(e) => set(i, { ...r, attack: { ...r.attack!, bonus: Number(e.target.value) } })} aria-label="Saldırı bonusu" title="Saldırı bonusu" />
                  <Input className={cx(sm, "w-24")} value={r.attack.damage} onChange={(e) => set(i, { ...r, attack: { ...r.attack!, damage: e.target.value } })} placeholder="1d6+2" aria-label="Hasar zarı" />
                  <Select className={cx(sm, "w-28")} value={r.attack.damageType} onChange={(e) => set(i, { ...r, attack: { ...r.attack!, damageType: e.target.value } })} aria-label="Hasar türü">
                    {Object.entries(DAMAGE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </Select>
                  <Input className={cx(sm, "w-24")} value={r.attack.reach ?? r.attack.range ?? ""} onChange={(e) => {
                    const v = e.target.value;
                    const ranged = v.includes("/");
                    set(i, { ...r, attack: { ...r.attack!, reach: ranged ? undefined : v || undefined, range: ranged ? v : undefined } });
                  }} placeholder="5 ft / 80/320 ft" aria-label="Erim ya da menzil" />
                </>
              )}
            </div>
          )}
        </div>
      ))}
      {value.length < max && <Button type="button" variant="ghost" className="h-7 px-2 text-xs" onClick={() => onChange([...value, { name: "", description: "" }])}><Plus size={12} /> Ekle</Button>}
    </fieldset>
  );
}

function Chips({ label, options, value, onChange }: { label: string; options: [string, string][]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset>
      <legend className="mb-1 text-xs text-text-muted">{label}</legend>
      <div className="flex flex-wrap gap-1">
        {options.map(([k, l]) => {
          const on = value.includes(k);
          return <button key={k} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])} className={cx("rounded-full border px-2 py-0.5 text-[11px]", on ? "border-gold bg-gold/10 text-parchment" : "border-line text-text-faint hover:text-parchment")}>{l}</button>;
        })}
      </div>
    </fieldset>
  );
}

/** Tanımı API girdisine çevirir (boş listeler/alanlar atlanır). */
function toInput(m: MonsterDef) {
  const clean = (xs?: Named[]) => (xs ?? []).filter((x) => x.name.trim() && x.description.trim());
  const opt = <T,>(xs: T[] | undefined) => (xs && xs.length ? xs : undefined);
  return {
    name: m.name, ...(m.nameEn && m.nameEn !== m.name ? { nameEn: m.nameEn } : {}), type: m.type, size: m.size, alignment: m.alignment,
    ac: m.ac, hp: m.hp, hitDice: m.hitDice, speed: Object.fromEntries(Object.entries(m.speed).filter(([, v]) => v > 0)),
    str: m.str, dex: m.dex, con: m.con, int: m.int, wis: m.wis, cha: m.cha,
    savingThrows: m.savingThrows && Object.keys(m.savingThrows).length ? m.savingThrows : undefined,
    skills: m.skills && Object.keys(m.skills).length ? m.skills : undefined,
    resistances: opt(m.resistances), immunities: opt(m.immunities), vulnerabilities: opt(m.vulnerabilities), conditionImmunities: opt(m.conditionImmunities),
    senses: m.senses, languages: m.languages, cr: m.cr,
    traits: opt(clean(m.traits)), actions: clean(m.actions), bonusActions: opt(clean(m.bonusActions)), reactions: opt(clean(m.reactions)), legendaryActions: opt(clean(m.legendaryActions)),
    description: m.description, habitat: m.habitat, behavior: m.behavior, ...(m.lore?.trim() ? { lore: m.lore } : {}),
  };
}

export function MonsterEditor({ initial, onClose, onSaved }: { initial: MonsterDef; onClose: () => void; onSaved: () => void }) {
  const [m, setM] = useState<MonsterDef>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; details: string[] } | null>(null);
  const editing = !!initial.key;
  const set = <K extends keyof MonsterDef>(k: K, v: MonsterDef[K]) => setM((x) => ({ ...x, [k]: v }));
  const num = (v: string) => (v === "" ? 0 : Number(v));
  const [skillPick, setSkillPick] = useState<string>(Object.keys(SKILLS)[0]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(editing ? `/api/codex/monsters/${initial.key}` : "/api/codex/monsters", editing ? "PUT" : "POST", toInput(m));
      onSaved();
    } catch (err) {
      setError({ message: (err as Error).message, details: err instanceof StudioApiError ? err.details : [] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-5 rounded-lg border border-gold/40 bg-surface/60 p-4">
      <div className="flex items-center gap-2">
        <h2 className="font-display text-xl text-parchment">{editing ? `Düzenle: ${initial.name}` : "Yeni canavar"}</h2>
        <button type="button" className="ml-auto text-text-faint hover:text-parchment" onClick={onClose} aria-label="Kapat"><X size={18} /></button>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Ad" className="sm:col-span-2"><Input required value={m.name} maxLength={80} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="İngilizce ad (isteğe bağlı)" className="sm:col-span-2"><Input value={m.nameEn === m.name ? "" : m.nameEn} maxLength={80} onChange={(e) => set("nameEn", e.target.value)} /></Field>
        <Field label="Tür"><Input required value={m.type} maxLength={60} onChange={(e) => set("type", e.target.value)} placeholder="Ölümsüz, Canavar…" /></Field>
        <Field label="Boyut"><Select value={m.size} onChange={(e) => set("size", e.target.value)}>{Object.entries(SIZES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Yönelim"><Input value={m.alignment} maxLength={60} onChange={(e) => set("alignment", e.target.value)} /></Field>
        <Field label="Meydan Okuma"><Select value={String(m.cr)} onChange={(e) => set("cr", Number(e.target.value))}>{CR_VALUES.map((c) => <option key={c} value={c}>{formatCr(c)}</option>)}</Select></Field>
        <Field label="Zırh Sınıfı"><Input type="number" min={1} max={30} value={m.ac} onChange={(e) => set("ac", num(e.target.value))} /></Field>
        <Field label="Can Puanı"><Input type="number" min={1} max={1000} value={m.hp} onChange={(e) => set("hp", num(e.target.value))} /></Field>
        <Field label="Can zarı" hint="ör. 4d8+8 — CP ile uyumlu olmalı"><Input value={m.hitDice} maxLength={20} onChange={(e) => set("hitDice", e.target.value)} /></Field>
        <Field label="Hız (ft)" className="sm:col-span-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(["walk", "fly", "swim", "climb"] as const).map((k) => {
              const label = { walk: "Yürüme", fly: "Uçma", swim: "Yüzme", climb: "Tırmanma" }[k];
              return (
                <label key={k} className="flex items-center gap-1.5 text-xs text-text-muted">
                  <span className="w-16 shrink-0">{label}</span>
                  <Input className={cx(sm, "w-full")} type="number" min={0} max={200} value={m.speed[k] ?? 0} onChange={(e) => set("speed", { ...m.speed, [k]: num(e.target.value) })} aria-label={`${label} hızı`} />
                </label>
              );
            })}
          </div>
        </Field>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {ABILITIES.map((a: Ability) => (
          <div key={a} className="space-y-1 rounded border border-line/60 p-2 text-center">
            <p className="text-[11px] font-bold tracking-wider text-gold-dim">{ABILITY_INFO[a].short}</p>
            <Input className={cx(sm, "text-center")} type="number" min={1} max={30} value={m[a]} onChange={(e) => set(a, num(e.target.value))} aria-label={ABILITY_INFO[a].tr} />
            <Input className={cx(sm, "text-center")} type="number" min={-5} max={20} value={m.savingThrows?.[a] ?? ""} placeholder="kurtarma" onChange={(e) => {
              const st = { ...(m.savingThrows ?? {}) };
              if (e.target.value === "") delete st[a];
              else st[a] = Number(e.target.value);
              set("savingThrows", st);
            }} aria-label={`${ABILITY_INFO[a].tr} kurtarma bonusu`} title="Kurtarma bonusu (boş: yetenek değiştiricisi)" />
          </div>
        ))}
      </div>

      <fieldset className="space-y-1.5">
        <legend className="text-xs text-text-muted">Beceriler</legend>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(m.skills ?? {}).map(([k, v]) => (
            <span key={k} className="flex items-center gap-1 rounded border border-line px-1.5 py-0.5 text-xs">
              {(SKILLS as Record<string, { tr: string }>)[k]?.tr ?? k}
              <Input className="h-6 w-14 py-0 text-xs" type="number" min={-5} max={20} value={v} onChange={(e) => set("skills", { ...m.skills, [k]: Number(e.target.value) })} aria-label={`${k} bonusu`} />
              <button type="button" onClick={() => { const s = { ...m.skills }; delete s[k]; set("skills", s); }} aria-label="Beceriyi çıkar" className="text-text-faint hover:text-danger"><X size={11} /></button>
            </span>
          ))}
          <Select className={cx(sm, "w-40")} value={skillPick} onChange={(e) => setSkillPick(e.target.value)} aria-label="Beceri seç">{Object.entries(SKILLS).map(([k, v]) => <option key={k} value={k}>{v.tr}</option>)}</Select>
          <Button type="button" variant="ghost" className="h-8 px-2 text-xs" onClick={() => set("skills", { ...(m.skills ?? {}), [skillPick]: (m.skills ?? {})[skillPick] ?? 2 })}><Plus size={12} /> Beceri</Button>
        </div>
      </fieldset>

      <div className="grid gap-3 md:grid-cols-2">
        <Chips label="Dirençler" options={Object.entries(DAMAGE_TYPES)} value={m.resistances ?? []} onChange={(v) => set("resistances", v)} />
        <Chips label="Hasar bağışıklıkları" options={Object.entries(DAMAGE_TYPES)} value={m.immunities ?? []} onChange={(v) => set("immunities", v)} />
        <Chips label="Zayıflıklar" options={Object.entries(DAMAGE_TYPES)} value={m.vulnerabilities ?? []} onChange={(v) => set("vulnerabilities", v)} />
        <Chips label="Durum bağışıklıkları" options={Object.entries(CONDITIONS).map(([k, c]) => [k, c.tr])} value={m.conditionImmunities ?? []} onChange={(v) => set("conditionImmunities", v)} />
        <Field label="Duyular"><Input value={m.senses} maxLength={200} onChange={(e) => set("senses", e.target.value)} placeholder="Karanlık görüş 60 ft, Pasif Algı 12" /></Field>
        <Field label="Diller"><Input value={m.languages} maxLength={200} onChange={(e) => set("languages", e.target.value)} /></Field>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <NamedList title="Eylemler" attacks value={m.actions} onChange={(v) => set("actions", v)} />
        <div className="space-y-4">
          <NamedList title="Özellikler" value={m.traits ?? []} onChange={(v) => set("traits", v)} />
          <NamedList title="Bonus eylemler" max={6} value={m.bonusActions ?? []} onChange={(v) => set("bonusActions", v)} />
          <NamedList title="Tepkiler" max={6} value={m.reactions ?? []} onChange={(v) => set("reactions", v)} />
          <NamedList title="Efsanevi eylemler" max={6} value={m.legendaryActions ?? []} onChange={(v) => set("legendaryActions", v)} />
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Açıklama" className="md:col-span-2"><Textarea rows={2} maxLength={2000} value={m.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <Field label="Yaşam alanı"><Input value={m.habitat} maxLength={200} onChange={(e) => set("habitat", e.target.value)} /></Field>
        <Field label="Davranış"><Input value={m.behavior} maxLength={1000} onChange={(e) => set("behavior", e.target.value)} /></Field>
        <Field label="Hikâye geçmişi (lore)" className="md:col-span-2" hint="Oyuncu yalnızca “Keşfedilmiş” düzeyde görür"><Textarea rows={3} maxLength={4000} value={m.lore ?? ""} onChange={(e) => set("lore", e.target.value)} /></Field>
      </div>

      <ErrorBox error={error} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>Vazgeç</Button>
        <Button type="submit" disabled={busy}><Save size={14} /> {editing ? "Kaydet" : "Oluştur"}</Button>
      </div>
    </form>
  );
}
