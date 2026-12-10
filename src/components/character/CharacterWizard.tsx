"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Dices, Minus, Plus, RotateCcw, Sparkles } from "lucide-react";
import clsx from "clsx";
import { ABILITIES, ABILITY_INFO, ALIGNMENTS, LANGUAGES, SIZES, SKILLS, SKILL_KEYS, TOOLS, type Ability, type Skill } from "@/content/srd/core";
import { CLASSES, CLASS_KEYS } from "@/content/srd/classes";
import { SPECIES, SPECIES_KEYS } from "@/content/srd/species";
import { BACKGROUNDS, FEATS, FIGHTING_STYLES, ORIGIN_FEATS } from "@/content/srd/backgrounds";
import { SPELLS } from "@/content/srd/spells";
import { findCatalogEntry } from "@/content/srd/equipment";
import {
  abilityModifier, applyBonuses, maxHitPoints, pointBuyCost, POINT_BUY_BUDGET, STANDARD_ARRAY,
  validateBackgroundBonus, validatePointBuy, validateStandardArray, validateRolledScores, type AbilityScores,
} from "@/engine/rules";
import { validateCreation, type CharacterCreationInput } from "@/engine/character";
import { previewCharacter } from "@/engine/preview";
import { choicesForLevel } from "@/engine/choices";
import { formatModifier } from "@/engine/dice";
import { Badge, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { CharacterSketch } from "@/components/sketch/CharacterSketch";

const DRAFT_KEY = "chronicles:character-draft:v1";

type Draft = CharacterCreationInput & { rolledSignature?: string; bonusMode: "2-1" | "1-1-1" };

const EMPTY_SCORES: AbilityScores = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };

const INITIAL: Draft = {
  name: "",
  speciesKey: "",
  classKey: "",
  classSkills: [],
  backgroundKey: "",
  backgroundBonus: {},
  bonusMode: "2-1",
  abilityMethod: "standard",
  baseScores: { ...EMPTY_SCORES },
  languages: [],
  classEquipment: "package",
  backgroundEquipment: "package",
  cantrips: [],
  spells: [],
};

const STEPS = [
  { key: "basics", label: "Kimlik" },
  { key: "species", label: "Tür" },
  { key: "class", label: "Sınıf" },
  { key: "background", label: "Geçmiş" },
  { key: "abilities", label: "Yetenekler" },
  { key: "spells", label: "Büyüler" },
  { key: "gear", label: "Ekipman & Dil" },
  { key: "story", label: "Hikâye" },
  { key: "summary", label: "Özet" },
] as const;
type StepKey = (typeof STEPS)[number]["key"];

function toggle<T>(list: T[], v: T, max: number): T[] {
  if (list.includes(v)) return list.filter((x) => x !== v);
  if (list.length >= max) return max === 1 ? [v] : list;
  return [...list, v];
}

export function CharacterWizard() {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(INITIAL);
  const [step, setStep] = useState<StepKey>("basics");
  const [loaded, setLoaded] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [rolling, setRolling] = useState(false);
  const [rollDetails, setRollDetails] = useState<{ results: number[]; kept: number[] }[]>([]);

  // Taslak otomatik kaydı (tarayıcıda)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) setDraft({ ...INITIAL, ...JSON.parse(raw) });
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {}
  }, [draft, loaded]);

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const species = SPECIES[draft.speciesKey];
  const cls = CLASSES[draft.classKey];
  const bg = BACKGROUNDS[draft.backgroundKey];
  const isCaster = !!cls && cls.casterType !== "none";
  const visibleSteps = STEPS.filter((s) => s.key !== "spells" || isCaster || bg?.originFeat === "magic-initiate");
  const stepIndex = visibleSteps.findIndex((s) => s.key === step);

  const finalScores = useMemo(() => {
    const base = Object.fromEntries(ABILITIES.map((a) => [a, draft.baseScores[a] || 0])) as AbilityScores;
    return applyBonuses(base, draft.backgroundBonus);
  }, [draft.baseScores, draft.backgroundBonus]);
  const scoresComplete = ABILITIES.every((a) => draft.baseScores[a] > 0);

  const input: CharacterCreationInput = useMemo(() => {
    const { bonusMode: _bm, rolledSignature: _rs, ...rest } = draft;
    void _bm; void _rs;
    return { ...rest, size: draft.size ?? species?.sizes[0] };
  }, [draft, species]);

  const preview = useMemo(() => (scoresComplete && cls && species && bg ? previewCharacter(input) : null), [input, scoresComplete, cls, species, bg]);

  // ─── Adım doğrulamaları ───
  function stepErrors(k: StepKey): string[] {
    const e: string[] = [];
    switch (k) {
      case "basics":
        if (!draft.name.trim()) e.push("Karakterine bir ad ver");
        break;
      case "species":
        if (!species) e.push("Bir tür seç");
        else {
          if (species.options && !draft.speciesOption) e.push(`${species.options.label} seç`);
          if (species.skillChoice && (draft.speciesSkills?.length ?? 0) !== species.skillChoice.count) e.push(`${species.skillChoice.count} beceri seç`);
          if (species.bonusOriginFeat && !draft.versatileFeat) e.push("Bir köken özelliği seç");
          if (draft.versatileFeat === "skilled" && (draft.skilledSkills?.length ?? 0) !== 3) e.push("Becerili için 3 beceri seç");
        }
        break;
      case "class":
        if (!cls) e.push("Bir sınıf seç");
        else {
          if (draft.classSkills.length !== cls.skillChoices.count) e.push(`${cls.skillChoices.count} sınıf becerisi seç`);
          if (cls.key === "fighter" && !draft.fightingStyle) e.push("Bir dövüş stili seç");
        }
        break;
      case "background":
        if (!bg) e.push("Bir geçmiş seç");
        else {
          e.push(...validateBackgroundBonus(draft.backgroundBonus, bg.abilityOptions).errors);
          // Geçmiş seçilince çakışan sınıf becerileri otomatik düşer; eksik kaldıysa söyle
          if (cls && draft.classSkills.length < cls.skillChoices.count) {
            e.push(`Bazı sınıf becerilerin bu geçmişten geliyor — Sınıf adımında ${cls.skillChoices.count - draft.classSkills.length} yeni beceri seç`);
          }
          const ex = levelOneExpertise(draft);
          if (ex) {
            const picked = draft.expertise ?? [];
            if (picked.length !== ex.count || picked.some((s) => !ex.from.includes(s))) e.push(`Uzmanlık için ${ex.count} yeterli beceri seç`);
          }
          const chosen = [...(draft.speciesSkills ?? []), ...(draft.skilledSkills ?? [])];
          for (const s of bg.skills) {
            if (chosen.includes(s)) e.push(`${SKILLS[s].tr} bu geçmişten zaten geliyor — Tür adımında yerine başka bir beceri seç`);
          }
        }
        break;
      case "abilities":
        if (!scoresComplete) e.push("Tüm yetenek puanlarını ata");
        else if (draft.abilityMethod === "standard") e.push(...validateStandardArray(draft.baseScores).errors);
        else if (draft.abilityMethod === "pointbuy") e.push(...validatePointBuy(draft.baseScores).errors);
        else e.push(...validateRolledScores(draft.baseScores, draft.rolledPool ?? []).errors);
        break;
      case "spells":
        if (cls && isCaster) {
          const nc = cls.cantripsKnown?.[0] ?? 0;
          const ns = cls.key === "wizard" ? 6 : (cls.preparedSpells?.[0] ?? 0);
          if (draft.cantrips.length !== nc) e.push(`${nc} cantrip seç`);
          if (draft.spells.length !== ns) e.push(`${ns} adet 1. seviye büyü seç`);
        }
        if (bg?.originFeat === "magic-initiate") {
          if ((draft.initiateCantrips?.length ?? 0) !== 2) e.push("Büyüye Giriş: 2 cantrip seç");
          if (!draft.initiateSpell) e.push("Büyüye Giriş: 1 büyü seç");
        }
        break;
      case "gear":
        if (draft.languages.length !== 2) e.push("2 dil seç");
        break;
    }
    return e;
  }
  const currentErrors = step === "summary" ? (scoresComplete ? validateCreation(input) : ["Yetenek puanları eksik"]) : stepErrors(step);

  function go(delta: number) {
    const next = visibleSteps[stepIndex + delta];
    if (next) {
      setStep(next.key);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function rollScores() {
    setRolling(true);
    try {
      const res = await fetch("/api/dice/ability-scores", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setRollDetails(json.details);
      set({ rolledPool: json.pool, rolledSignature: json.signature, baseScores: { ...EMPTY_SCORES } });
    } catch (e) {
      setServerErrors([(e as Error).message || "Zar atılamadı"]);
    } finally {
      setRolling(false);
    }
  }

  async function submit() {
    setSubmitting(true);
    setServerErrors([]);
    try {
      const res = await fetch("/api/characters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, rolledSignature: draft.rolledSignature }),
      });
      const json = await res.json();
      if (!res.ok) {
        setServerErrors([json.error, ...(json.details ?? [])]);
        return;
      }
      localStorage.removeItem(DRAFT_KEY);
      router.push(`/characters/${json.id}`);
      router.refresh();
    } catch {
      setServerErrors(["Sunucuya ulaşılamadı; taslağın tarayıcıda saklı."]);
    } finally {
      setSubmitting(false);
    }
  }

  function resetDraft() {
    if (!confirm("Taslak silinsin ve baştan başlansın mı?")) return;
    setDraft(INITIAL);
    setStep("basics");
    setRollDetails([]);
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <div className="min-w-0">
        {/* Adım çubuğu */}
        <ol className="mb-6 flex gap-1 overflow-x-auto pb-2" aria-label="Oluşturma adımları">
          {visibleSteps.map((s, i) => {
            const done = i < stepIndex && stepErrors(s.key).length === 0;
            return (
              <li key={s.key} className="shrink-0">
                <button
                  onClick={() => setStep(s.key)}
                  className={clsx(
                    "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors",
                    s.key === step ? "border-gold bg-gold/10 text-gold-bright" : done ? "border-emerald/40 text-emerald" : "border-line text-text-muted hover:border-line-strong",
                  )}
                >
                  {done ? <Check size={12} /> : <span className="font-display">{i + 1}</span>}
                  {s.label}
                </button>
              </li>
            );
          })}
        </ol>

        <div className="panel panel-ornate p-5 sm:p-7 animate-fade-in" key={step}>
          {step === "basics" && <BasicsStep draft={draft} set={set} />}
          {step === "species" && <SpeciesStep draft={draft} set={set} />}
          {step === "class" && <ClassStep draft={draft} set={set} />}
          {step === "background" && <BackgroundStep draft={draft} set={set} />}
          {step === "abilities" && <AbilitiesStep draft={draft} set={set} onRoll={rollScores} rolling={rolling} rollDetails={rollDetails} />}
          {step === "spells" && <SpellsStep draft={draft} set={set} />}
          {step === "gear" && <GearStep draft={draft} set={set} />}
          {step === "story" && <StoryStep draft={draft} set={set} />}
          {step === "summary" && <SummaryStep draft={draft} preview={preview} />}

          {(currentErrors.length > 0 || serverErrors.length > 0) && (
            <ul className="mt-6 space-y-1 rounded-lg border border-ember/30 bg-ember/5 px-4 py-3 text-sm text-ember">
              {[...serverErrors, ...currentErrors].map((e) => <li key={e}>• {e}</li>)}
            </ul>
          )}

          <div className="mt-8 flex items-center justify-between gap-3 border-t border-line pt-5">
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => go(-1)} disabled={stepIndex === 0}><ChevronLeft size={16} />Geri</Button>
              <Button variant="ghost" onClick={resetDraft} title="Taslağı sıfırla"><RotateCcw size={15} /></Button>
            </div>
            {step === "summary" ? (
              <Button onClick={submit} disabled={submitting || currentErrors.length > 0}>
                <Sparkles size={16} />{submitting ? "Kroniğe yazılıyor…" : "Karakteri Oluştur"}
              </Button>
            ) : (
              <Button onClick={() => go(1)} disabled={currentErrors.length > 0}>İleri<ChevronRight size={16} /></Button>
            )}
          </div>
        </div>
      </div>

      <LivePreview draft={draft} finalScores={finalScores} scoresComplete={scoresComplete} preview={preview} />
    </div>
  );
}

// ─────────────────────────── ADIMLAR ───────────────────────────

type StepProps = { draft: Draft; set: (p: Partial<Draft>) => void };

function StepTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h2 className="font-display text-xl text-parchment">{title}</h2>
      {children && <p className="mt-1 text-sm text-text-muted">{children}</p>}
    </div>
  );
}

function ChoiceCard({ selected, onClick, title, subtitle, children }: { selected: boolean; onClick: () => void; title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={clsx(
        "rounded-lg border p-4 text-left transition-all",
        selected ? "border-gold bg-gold/[0.07] shadow-[0_0_0_1px_rgba(201,164,92,0.4)]" : "border-line bg-night/40 hover:border-line-strong hover:bg-surface-2",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className={clsx("font-display text-base", selected ? "text-gold-bright" : "text-parchment")}>{title}</p>
          {subtitle && <p lang="en" className="term-en text-[11px] uppercase tracking-wider text-text-faint">{subtitle}</p>}
        </div>
        {selected && <Check size={16} className="text-gold" />}
      </div>
      {children && <div className="mt-2 text-xs text-text-muted">{children}</div>}
    </button>
  );
}

function SkillPicker({ pool, selected, max, disabled = [], onChange }: { pool: Skill[]; selected: Skill[]; max: number; disabled?: Skill[]; onChange: (s: Skill[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {pool.map((s) => {
        const on = selected.includes(s);
        const off = disabled.includes(s) && !on;
        return (
          <button
            key={s}
            type="button"
            disabled={off}
            onClick={() => onChange(toggle(selected, s, max))}
            className={clsx(
              "rounded-full border px-3 py-1 text-xs transition-colors",
              on ? "border-gold bg-gold/10 text-gold-bright" : "border-line text-text-muted hover:border-line-strong",
              off && "cursor-not-allowed line-through opacity-40",
            )}
          >
            {SKILLS[s].tr} <span className="text-text-faint">· {ABILITY_INFO[SKILLS[s].ability].short}</span>
          </button>
        );
      })}
    </div>
  );
}

function BasicsStep({ draft, set }: StepProps) {
  return (
    <>
      <StepTitle title="Kimsin, yolcu?">Karakterinin adı ve görünüşü. Ad dışındaki alanlar isteğe bağlıdır; sonra da düzenleyebilirsin.</StepTitle>
      <div className="flex flex-col gap-5 lg:flex-row-reverse lg:items-start">
        <figure className="mx-auto w-36 shrink-0 lg:sticky lg:top-4">
          <div className="overflow-hidden rounded-lg border border-gold-dim/50 shadow-lg"><CharacterSketch character={draft} detail className="block h-auto w-full" /></div>
          <figcaption className="mt-1.5 text-center text-[11px] text-text-faint">Saç, göz, ten ve görünüş alanlarını doldurdukça eskiz güncellenir.</figcaption>
        </figure>
      <div className="grid flex-1 gap-4 sm:grid-cols-2">
        <Field label="Karakter adı" className="sm:col-span-2">
          <Input value={draft.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} placeholder="ör. Selvira Karayel" autoFocus />
        </Field>
        <Field label="Tercih edilen hitap"><Input value={draft.pronouns ?? ""} onChange={(e) => set({ pronouns: e.target.value })} placeholder="ör. o, Leydi, Usta" /></Field>
        <Field label="Yaş"><Input value={draft.age ?? ""} onChange={(e) => set({ age: e.target.value })} /></Field>
        <Field label="Boy"><Input value={draft.height ?? ""} onChange={(e) => set({ height: e.target.value })} /></Field>
        <Field label="Saç"><Input value={draft.hair ?? ""} onChange={(e) => set({ hair: e.target.value })} /></Field>
        <Field label="Göz rengi"><Input value={draft.eyes ?? ""} onChange={(e) => set({ eyes: e.target.value })} /></Field>
        <Field label="Ten rengi"><Input value={draft.skin ?? ""} onChange={(e) => set({ skin: e.target.value })} /></Field>
        <Field label="Yönelim (Alignment)">
          <Select value={draft.alignment ?? ""} onChange={(e) => set({ alignment: e.target.value || undefined })}>
            <option value="">— Seçilmedi —</option>
            {Object.entries(ALIGNMENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="Ayırt edici özellikler"><Input value={draft.distinguishingMarks ?? ""} onChange={(e) => set({ distinguishingMarks: e.target.value })} placeholder="yara izi, dövme, tuhaf bir alışkanlık…" /></Field>
        <Field label="Görünüş" className="sm:col-span-2"><Textarea value={draft.appearance ?? ""} onChange={(e) => set({ appearance: e.target.value })} /></Field>
        <Field label="Kısa tanım" className="sm:col-span-2"><Textarea value={draft.description ?? ""} onChange={(e) => set({ description: e.target.value })} placeholder="Onu bir cümleyle anlat." /></Field>
      </div>
      </div>
    </>
  );
}

function SpeciesStep({ draft, set }: StepProps) {
  const sp = SPECIES[draft.speciesKey];
  const bgSkills = BACKGROUNDS[draft.backgroundKey]?.skills ?? [];
  const taken = [...bgSkills, ...draft.classSkills];
  return (
    <>
      <StepTitle title="Tür (Species)">2024 kurallarında tür; boyut, hız, görüş ve doğuştan yetenekler verir. Yetenek puanı artışları geçmişten gelir.</StepTitle>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {SPECIES_KEYS.map((k) => {
          const s = SPECIES[k];
          return (
            <ChoiceCard key={k} selected={draft.speciesKey === k} title={s.name} subtitle={s.nameEn}
              onClick={() => set({ speciesKey: k, speciesOption: undefined, speciesSkills: [], versatileFeat: undefined, skilledSkills: [], size: s.sizes[0] })}>
              {s.tagline}
            </ChoiceCard>
          );
        })}
      </div>
      {sp && (
        <div className="mt-6 space-y-5 border-t border-line pt-6">
          <div className="flex flex-wrap gap-2">
            <Badge tone="gold">Hız {sp.speed} ft</Badge>
            {sp.darkvision > 0 && <Badge tone="arcane">Karanlık Görüş {sp.darkvision} ft</Badge>}
            <Badge>{sp.sizes.map((z) => SIZES[z]).join(" / ")}</Badge>
            {sp.resistances.map((r) => <Badge key={r} tone="emerald">Direnç: {r}</Badge>)}
          </div>
          <ul className="space-y-2">
            {sp.traits.map((t) => (
              <li key={t.key} className="text-sm"><span className="font-semibold text-parchment">{t.name}</span> <span lang="en" className="term-en text-text-faint">({t.nameEn})</span> — <span className="text-text-muted">{t.description}</span></li>
            ))}
          </ul>
          {sp.sizes.length > 1 && (
            <Field label="Boyut">
              <Select value={draft.size ?? sp.sizes[0]} onChange={(e) => set({ size: e.target.value })}>
                {sp.sizes.map((z) => <option key={z} value={z}>{SIZES[z]}</option>)}
              </Select>
            </Field>
          )}
          {sp.options && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">{sp.options.label}</p>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {sp.options.choices.map((o) => (
                  <ChoiceCard key={o.key} selected={draft.speciesOption === o.key} title={o.name} onClick={() => set({ speciesOption: o.key })}>{o.description}</ChoiceCard>
                ))}
              </div>
            </div>
          )}
          {sp.skillChoice && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Beceri yeterliliği ({sp.skillChoice.count})</p>
              <SkillPicker pool={sp.skillChoice.from === "any" ? SKILL_KEYS : sp.skillChoice.from} selected={draft.speciesSkills ?? []} max={sp.skillChoice.count} disabled={taken} onChange={(s) => set({ speciesSkills: s })} />
            </div>
          )}
          {sp.bonusOriginFeat && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Çok Yönlü: Köken Özelliği</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {ORIGIN_FEATS.filter((f) => f.key !== "magic-initiate").map((f) => (
                  <ChoiceCard key={f.key} selected={draft.versatileFeat === f.key} title={f.name} subtitle={f.nameEn} onClick={() => set({ versatileFeat: f.key, skilledSkills: [] })}>{f.description}</ChoiceCard>
                ))}
              </div>
              {draft.versatileFeat === "skilled" && (
                <div className="mt-4">
                  <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Becerili: 3 beceri</p>
                  <SkillPicker pool={SKILL_KEYS} selected={draft.skilledSkills ?? []} max={3} disabled={[...taken, ...(draft.speciesSkills ?? [])]} onChange={(s) => set({ skilledSkills: s })} />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

function ClassStep({ draft, set }: StepProps) {
  const cls = CLASSES[draft.classKey];
  const bgSkills = BACKGROUNDS[draft.backgroundKey]?.skills ?? [];
  return (
    <>
      <StepTitle title="Sınıf (Class)">Sınıfın; savaştaki rolünü, can zarını ve kazanacağın özellikleri belirler.</StepTitle>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {CLASS_KEYS.map((k) => {
          const c = CLASSES[k];
          return (
            <ChoiceCard key={k} selected={draft.classKey === k} title={c.name} subtitle={c.nameEn}
              onClick={() => set({ classKey: k, classSkills: [], fightingStyle: undefined, cantrips: [], spells: [], expertise: [] })}>
              <span className="mb-1 block text-text-faint">Can zarı d{c.hitDie}</span>
              {c.tagline}
            </ChoiceCard>
          );
        })}
      </div>
      {cls && (
        <div className="mt-6 space-y-5 border-t border-line pt-6">
          <div className="flex flex-wrap gap-2">
            <Badge tone="gold">Can Zarı d{cls.hitDie}</Badge>
            <Badge>Ana: {cls.primaryAbilities.map((a) => ABILITY_INFO[a].tr).join(" / ")}</Badge>
            <Badge>Kurtarma: {cls.savingThrows.map((a) => ABILITY_INFO[a].tr).join(", ")}</Badge>
            {cls.casterType !== "none" && <Badge tone="arcane">Büyü: {ABILITY_INFO[cls.spellcastingAbility!].tr}</Badge>}
          </div>
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">1. seviye özellikleri</p>
            <ul className="space-y-1.5">
              {cls.features.filter((f) => f.level === 1).map((f) => (
                <li key={f.key} className="text-sm"><span className="font-semibold text-parchment">{f.name}</span> <span lang="en" className="term-en text-text-faint">({f.nameEn})</span> — <span className="text-text-muted">{f.description}</span></li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Sınıf becerileri ({draft.classSkills.length}/{cls.skillChoices.count})</p>
            <SkillPicker pool={cls.skillChoices.from === "any" ? SKILL_KEYS : cls.skillChoices.from} selected={draft.classSkills} max={cls.skillChoices.count} disabled={bgSkills} onChange={(s) => set({ classSkills: s })} />
            {bgSkills.length > 0 && <p className="mt-2 text-xs text-text-faint">Üstü çizili beceriler geçmişinden zaten geliyor.</p>}
          </div>
          {cls.key === "fighter" && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Dövüş Stili</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {FIGHTING_STYLES.map((f) => (
                  <ChoiceCard key={f.key} selected={draft.fightingStyle === f.key} title={f.name} subtitle={f.nameEn} onClick={() => set({ fightingStyle: f.key })}>{f.description}</ChoiceCard>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function BackgroundStep({ draft, set }: StepProps) {
  const bg = BACKGROUNDS[draft.backgroundKey];
  const opts = bg?.abilityOptions ?? [];
  const two = Object.entries(draft.backgroundBonus).find(([, v]) => v === 2)?.[0];
  const one = Object.entries(draft.backgroundBonus).find(([, v]) => v === 1)?.[0];
  const expertiseChoice = levelOneExpertise(draft);
  return (
    <>
      <StepTitle title="Geçmiş (Background)">Geçmişin; yetenek puanı artışlarını, bir köken özelliğini, iki beceriyi ve bir aleti belirler.</StepTitle>
      <div className="grid gap-3 sm:grid-cols-2">
        {Object.values(BACKGROUNDS).map((b) => (
          <ChoiceCard key={b.key} selected={draft.backgroundKey === b.key} title={b.name} subtitle={b.nameEn}
            onClick={() => {
              const clash = draft.classSkills.filter((s) => !b.skills.includes(s));
              set({ backgroundKey: b.key, backgroundBonus: {}, initiateCantrips: [], initiateSpell: undefined, classSkills: clash, expertise: [] });
            }}>
            <p>{b.description}</p>
            <p className="mt-2 text-text-faint">
              {b.abilityOptions.map((a) => ABILITY_INFO[a].short).join(" · ")} — {FEATS[b.originFeat].name} — {b.skills.map((s) => SKILLS[s].tr).join(", ")}
            </p>
          </ChoiceCard>
        ))}
      </div>
      {bg && (
        <div className="mt-6 space-y-5 border-t border-line pt-6">
          <div className="flex flex-wrap gap-2">
            <Badge tone="gold">Köken: {FEATS[bg.originFeat].name}{bg.featOption ? ` (${CLASSES[bg.featOption].name})` : ""}</Badge>
            {bg.skills.map((s) => <Badge key={s}>{SKILLS[s].tr}</Badge>)}
            <Badge>{TOOLS[bg.tool as keyof typeof TOOLS] ?? bg.tool}</Badge>
          </div>
          <p className="text-sm text-text-muted">{FEATS[bg.originFeat].description}</p>
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Yetenek puanı artışı</p>
            <div className="mb-3 flex gap-2">
              {(["2-1", "1-1-1"] as const).map((m) => (
                <button key={m} type="button" onClick={() => set({ bonusMode: m, backgroundBonus: m === "1-1-1" ? Object.fromEntries(opts.map((a) => [a, 1])) : {} })}
                  className={clsx("rounded-full border px-3 py-1 text-xs", draft.bonusMode === m ? "border-gold text-gold-bright" : "border-line text-text-muted")}>
                  {m === "2-1" ? "+2 / +1" : "+1 / +1 / +1"}
                </button>
              ))}
            </div>
            {draft.bonusMode === "2-1" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="+2">
                  <Select value={two ?? ""} onChange={(e) => set({ backgroundBonus: { ...(one && one !== e.target.value ? { [one]: 1 } : {}), ...(e.target.value ? { [e.target.value]: 2 } : {}) } })}>
                    <option value="">— Seç —</option>
                    {opts.map((a) => <option key={a} value={a}>{ABILITY_INFO[a].tr}</option>)}
                  </Select>
                </Field>
                <Field label="+1">
                  <Select value={one ?? ""} onChange={(e) => set({ backgroundBonus: { ...(two && two !== e.target.value ? { [two]: 2 } : {}), ...(e.target.value ? { [e.target.value]: 1 } : {}) } })}>
                    <option value="">— Seç —</option>
                    {opts.filter((a) => a !== two).map((a) => <option key={a} value={a}>{ABILITY_INFO[a].tr}</option>)}
                  </Select>
                </Field>
              </div>
            ) : (
              <p className="text-sm text-text-muted">{opts.map((a) => ABILITY_INFO[a].tr).join(", ")} yeteneklerinin her biri +1 artar.</p>
            )}
          </div>
          {expertiseChoice && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">
                {CLASSES[draft.classKey].name} Uzmanlığı ({draft.expertise?.length ?? 0}/{expertiseChoice.count})
              </p>
              <SkillPicker pool={expertiseChoice.from} selected={draft.expertise ?? []} max={expertiseChoice.count} onChange={(s) => set({ expertise: s })} />
              <p className="mt-2 text-xs text-text-faint">Uzmanlık, yeterli olduğun becerilerde yeterlilik bonusunu ikiye katlar.</p>
            </div>
          )}
        </div>
      )}
    </>
  );
}

/** 1. seviyede Uzmanlık veren sınıf için seçilebilir beceriler (tüm köken + sınıf yeterlilikleri) */
function levelOneExpertise(draft: Draft) {
  const cls = CLASSES[draft.classKey];
  const bg = BACKGROUNDS[draft.backgroundKey];
  if (!cls || !bg) return null;
  const proficient = [...new Set([...bg.skills, ...draft.classSkills, ...(draft.speciesSkills ?? []), ...(draft.skilledSkills ?? [])])];
  return choicesForLevel(cls, 1, proficient, []).expertise;
}

function AbilitiesStep({ draft, set, onRoll, rolling, rollDetails }: StepProps & { onRoll: () => void; rolling: boolean; rollDetails: { results: number[]; kept: number[] }[] }) {
  const method = draft.abilityMethod;
  const cls = CLASSES[draft.classKey];
  const setScore = (a: Ability, v: number) => set({ baseScores: { ...draft.baseScores, [a]: v } });
  const pool: number[] = method === "standard" ? [...STANDARD_ARRAY] : method === "roll" ? (draft.rolledPool ?? []) : [];

  function availableFor(a: Ability) {
    const used = ABILITIES.filter((x) => x !== a).map((x) => draft.baseScores[x]).filter(Boolean);
    const remaining = [...pool];
    for (const u of used) {
      const i = remaining.indexOf(u);
      if (i >= 0) remaining.splice(i, 1);
    }
    return remaining;
  }

  const switchMethod = (m: Draft["abilityMethod"]) =>
    set({ abilityMethod: m, baseScores: m === "pointbuy" ? { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 } : { ...EMPTY_SCORES }, rolledPool: m === "roll" ? draft.rolledPool : undefined });

  const cost = method === "pointbuy" ? pointBuyCost(draft.baseScores) : 0;

  return (
    <>
      <StepTitle title="Yetenek Puanları (Ability Scores)">
        {cls ? <>{cls.name} için önemli: <span className="text-gold">{cls.primaryAbilities.map((a) => ABILITY_INFO[a].tr).join(", ")}</span>. </> : null}
        Geçmiş artışları otomatik eklenir.
      </StepTitle>
      <div className="mb-6 flex flex-wrap gap-2">
        {([["standard", "Standart Dizi"], ["pointbuy", "Puan Satın Alma"], ["roll", "Zar At (4d6)"]] as const).map(([m, l]) => (
          <button key={m} type="button" onClick={() => switchMethod(m)} className={clsx("rounded-full border px-4 py-1.5 text-sm", method === m ? "border-gold bg-gold/10 text-gold-bright" : "border-line text-text-muted hover:border-line-strong")}>{l}</button>
        ))}
      </div>

      {method === "pointbuy" && (
        <p className="mb-4 text-sm">Harcanan: <span className={clsx("font-semibold", cost > POINT_BUY_BUDGET ? "text-danger" : "text-gold-bright")}>{cost}</span> / {POINT_BUY_BUDGET}</p>
      )}
      {method === "roll" && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={onRoll} disabled={rolling}><Dices size={16} />{rolling ? "Atılıyor…" : draft.rolledPool ? "Yeniden At" : "Zarları At"}</Button>
          {draft.rolledPool && <span className="text-sm text-text-muted">Havuz: <span className="font-display text-gold-bright">{draft.rolledPool.join(" · ")}</span></span>}
          {rollDetails.length > 0 && (
            <div className="w-full text-xs text-text-faint">
              {rollDetails.map((r, i) => <span key={i} className="mr-3">[{r.results.join(", ")}]</span>)} — en düşük zar atıldı. Atışlar sunucuda yapılır ve kaydedilir.
            </div>
          )}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
        {ABILITIES.map((a) => {
          const base = draft.baseScores[a];
          const bonus = draft.backgroundBonus[a] ?? 0;
          const total = Math.min(20, (base || 0) + bonus);
          const primary = cls?.primaryAbilities.includes(a);
          return (
            <div key={a} className={clsx("rounded-lg border p-4", primary ? "border-gold-dim/60 bg-gold/[0.03]" : "border-line bg-night/40")}>
              <div className="flex min-w-0 items-baseline justify-between gap-2">
                <p className="font-display text-sm text-parchment">{ABILITY_INFO[a].tr}</p>
                <p lang="en" className="term-en truncate text-[10px] uppercase tracking-wider text-text-faint">{ABILITY_INFO[a].en}</p>
              </div>
              <div className="mt-3 flex items-center gap-2">
                {method === "pointbuy" ? (
                  <>
                    <button type="button" aria-label="Azalt" onClick={() => setScore(a, Math.max(8, base - 1))} disabled={base <= 8} className="rounded border border-line p-1 disabled:opacity-30"><Minus size={14} /></button>
                    <span className="font-display w-8 text-center text-xl">{base}</span>
                    <button type="button" aria-label="Artır" onClick={() => setScore(a, Math.min(15, base + 1))} disabled={base >= 15} className="rounded border border-line p-1 disabled:opacity-30"><Plus size={14} /></button>
                  </>
                ) : (
                  <Select value={base || ""} onChange={(e) => setScore(a, Number(e.target.value) || 0)} className="w-24" disabled={method === "roll" && !draft.rolledPool}>
                    <option value="">—</option>
                    {[...new Set(availableFor(a).concat(base ? [base] : []))].sort((x, y) => y - x).map((v) => <option key={v} value={v}>{v}</option>)}
                  </Select>
                )}
                {bonus > 0 && <Badge tone="gold">+{bonus}</Badge>}
                <span className="ml-auto text-right">
                  <span className="font-display block text-2xl text-gold-bright">{base ? total : "–"}</span>
                  <span className="text-xs text-text-muted">{base ? formatModifier(abilityModifier(total)) : ""}</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function SpellPicker({ list, selected, max, onChange }: { list: typeof SPELLS; selected: string[]; max: number; onChange: (v: string[]) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {list.map((s) => {
        const on = selected.includes(s.key);
        return (
          <button key={s.key} type="button" onClick={() => onChange(toggle(selected, s.key, max))}
            className={clsx("rounded-lg border p-3 text-left transition-colors", on ? "border-arcane/70 bg-arcane/10" : "border-line hover:border-line-strong", !on && selected.length >= max && max > 1 && "opacity-50")}>
            <div className="flex items-center justify-between">
              <span className={clsx("text-sm font-medium", on ? "text-arcane" : "text-parchment")}>{s.name}</span>
              <span lang="en" className="term-en text-[10px] text-text-faint">{s.nameEn}</span>
            </div>
            <p className="mt-1 line-clamp-2 text-xs text-text-muted">{s.description}</p>
            <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] text-text-faint">
              <span>{s.castingTime}</span>·<span>{s.range}</span>{s.concentration && <span className="text-ember">· Konsantrasyon</span>}{s.ritual && <span>· Ritüel</span>}
            </div>
          </button>
        );
      })}
    </div>
  );
}

function SpellsStep({ draft, set }: StepProps) {
  const cls = CLASSES[draft.classKey];
  const bg = BACKGROUNDS[draft.backgroundKey];
  const isCaster = cls && cls.casterType !== "none";
  const nc = cls?.cantripsKnown?.[0] ?? 0;
  const ns = cls?.key === "wizard" ? 6 : (cls?.preparedSpells?.[0] ?? 0);
  return (
    <>
      <StepTitle title="Büyüler (Spells)">
        {cls?.key === "wizard" ? "Büyücüler büyü kitabına 6 büyü yazar; ilk 4'ü hazırlanmış olarak başlar." : "Seçtiğin büyüler hazırlanmış olarak başlar; uzun dinlenmeden sonra değiştirebilirsin."}
      </StepTitle>
      {isCaster && (
        <div className="space-y-6">
          {nc > 0 && (
            <section>
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Cantripler ({draft.cantrips.length}/{nc})</p>
              <SpellPicker list={SPELLS.filter((s) => s.level === 0 && s.classes.includes(cls.key))} selected={draft.cantrips} max={nc} onChange={(v) => set({ cantrips: v })} />
            </section>
          )}
          <section>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">1. seviye büyüler ({draft.spells.length}/{ns})</p>
            <SpellPicker list={SPELLS.filter((s) => s.level === 1 && s.classes.includes(cls.key))} selected={draft.spells} max={ns} onChange={(v) => set({ spells: v })} />
          </section>
        </div>
      )}
      {bg?.originFeat === "magic-initiate" && bg.featOption && (
        <div className={clsx("space-y-6", isCaster && "mt-8 border-t border-line pt-6")}>
          <p className="font-display text-sm text-gold">Büyüye Giriş ({CLASSES[bg.featOption].name} listesi)</p>
          <section>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Cantripler ({draft.initiateCantrips?.length ?? 0}/2)</p>
            <SpellPicker list={SPELLS.filter((s) => s.level === 0 && s.classes.includes(bg.featOption!) && !draft.cantrips.includes(s.key))} selected={draft.initiateCantrips ?? []} max={2} onChange={(v) => set({ initiateCantrips: v })} />
          </section>
          <section>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">1. seviye büyü</p>
            <SpellPicker list={SPELLS.filter((s) => s.level === 1 && s.classes.includes(bg.featOption!))} selected={draft.initiateSpell ? [draft.initiateSpell] : []} max={1} onChange={(v) => set({ initiateSpell: v[0] })} />
          </section>
        </div>
      )}
    </>
  );
}

function GearStep({ draft, set }: StepProps) {
  const cls = CLASSES[draft.classKey];
  const bg = BACKGROUNDS[draft.backgroundKey];
  const std = Object.entries(LANGUAGES.standard).filter(([k]) => k !== "common");
  const itemsLabel = (items: { key: string; qty?: number }[]) =>
    items.map((i) => `${i.qty && i.qty > 1 ? `${i.qty}× ` : ""}${findCatalogEntry(i.key)?.name ?? i.key}`).join(", ");
  return (
    <>
      <StepTitle title="Ekipman ve Diller">Başlangıç paketini ya da altın karşılığını seç. Ortak Dil'i zaten biliyorsun; iki standart dil daha seç.</StepTitle>
      <div className="grid gap-4 lg:grid-cols-2">
        {cls && (
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">{cls.name} ekipmanı</p>
            <div className="grid gap-2">
              <ChoiceCard selected={draft.classEquipment === "package"} title="Başlangıç paketi" onClick={() => set({ classEquipment: "package" })}>{itemsLabel(cls.startingEquipment.items)}, {cls.startingEquipment.gp} GP</ChoiceCard>
              <ChoiceCard selected={draft.classEquipment === "gold"} title={`${cls.startingGoldAlternative} GP`} onClick={() => set({ classEquipment: "gold" })}>Ekipmanını kendin satın al.</ChoiceCard>
            </div>
          </div>
        )}
        {bg && (
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">{bg.name} ekipmanı</p>
            <div className="grid gap-2">
              <ChoiceCard selected={draft.backgroundEquipment === "package"} title="Geçmiş paketi" onClick={() => set({ backgroundEquipment: "package" })}>{itemsLabel(bg.equipment.items)}, {bg.equipment.gp} GP</ChoiceCard>
              <ChoiceCard selected={draft.backgroundEquipment === "gold"} title={`${bg.goldAlternative} GP`} onClick={() => set({ backgroundEquipment: "gold" })}>Ekipmanını kendin satın al.</ChoiceCard>
            </div>
          </div>
        )}
      </div>
      <div className="mt-6 border-t border-line pt-6">
        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Diller ({draft.languages.length}/2)</p>
        <div className="flex flex-wrap gap-2">
          {std.map(([k, v]) => {
            const on = draft.languages.includes(k);
            return (
              <button key={k} type="button" onClick={() => set({ languages: toggle(draft.languages, k, 2) })} className={clsx("rounded-full border px-3 py-1 text-xs", on ? "border-gold bg-gold/10 text-gold-bright" : "border-line text-text-muted hover:border-line-strong")}>{v}</button>
            );
          })}
        </div>
      </div>
    </>
  );
}

function StoryStep({ draft, set }: StepProps) {
  const fields: [keyof Draft, string, string][] = [
    ["personalityTraits", "Kişilik özellikleri", "Nasıl davranır, neye güler?"],
    ["ideals", "İdealler", "Neye inanır?"],
    ["bonds", "Bağlılıklar", "Kime veya neye bağlıdır?"],
    ["flaws", "Kusurlar", "Zaafı nedir?"],
    ["motivations", "Motivasyonlar", "Onu yola ne çıkardı?"],
    ["fears", "Korkular", "Gecenin karanlığında neyden korkar?"],
    ["family", "Aile", ""],
    ["relationships", "Geçmiş ilişkiler", ""],
    ["goals", "Hedefler", ""],
  ];
  return (
    <>
      <StepTitle title="Karakter Hikâyesi">Hepsi isteğe bağlı. Yapay zekâ destekli taslak oluşturma AI sağlayıcısı yapılandırıldığında (Ayarlar) bu ekrana eklenecek.</StepTitle>
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(([k, label, ph]) => (
          <Field key={k} label={label}><Textarea value={(draft[k] as string) ?? ""} placeholder={ph} onChange={(e) => set({ [k]: e.target.value } as Partial<Draft>)} className="min-h-20" /></Field>
        ))}
        <Field label="Karakter hikâyesi" className="sm:col-span-2"><Textarea value={draft.backstory ?? ""} onChange={(e) => set({ backstory: e.target.value })} className="min-h-40 font-prose text-lg" /></Field>
      </div>
    </>
  );
}

function SummaryStep({ draft, preview }: { draft: Draft; preview: ReturnType<typeof previewCharacter> | null }) {
  if (!preview?.ok) return <StepTitle title="Özet">Eksik adımlar var; aşağıdaki listeyi kontrol et.</StepTitle>;
  const { built, sheet } = preview;
  return (
    <>
      <div className="flex items-start gap-4">
        <div className="w-20 shrink-0 overflow-hidden rounded-lg border border-gold-dim/50 shadow-lg"><CharacterSketch character={draft} className="block h-auto w-full" /></div>
        <StepTitle title={draft.name}>
          {SPECIES[draft.speciesKey].name} {CLASSES[draft.classKey].name} · {BACKGROUNDS[draft.backgroundKey].name}
        </StepTitle>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        {[["Can Puanı", built.maxHp], ["Zırh Sınıfı", sheet.armorClass], ["İnisiyatif", formatModifier(sheet.initiative)], ["Hız", `${sheet.speed} ft`]].map(([l, v]) => (
          <div key={l as string} className="rounded-lg border border-line bg-night/40 p-3 text-center">
            <p className="text-[10px] uppercase tracking-widest text-text-muted">{l}</p>
            <p className="font-display mt-1 text-2xl text-gold-bright">{v}</p>
          </div>
        ))}
      </div>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Yeterli beceriler</p>
          <p className="text-sm text-parchment">{sheet.skills.filter((s) => s.proficient).map((s) => `${SKILLS[s.key].tr} ${formatModifier(s.modifier)}`).join(" · ")}</p>
        </div>
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Özellikler</p>
          <p className="text-sm text-parchment">{built.features.map((f) => f.name).join(" · ")}</p>
        </div>
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Saldırılar</p>
          <ul className="text-sm text-parchment">{sheet.attacks.map((a) => <li key={a.itemId}>{a.name}: {formatModifier(a.attackBonus)} · {a.damage}</li>)}</ul>
        </div>
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Envanter</p>
          <p className="text-sm text-parchment">{built.items.map((i) => `${i.qty > 1 ? `${i.qty}× ` : ""}${findCatalogEntry(i.key)?.name ?? i.key}`).join(", ")} · {built.gp} GP</p>
        </div>
      </div>
    </>
  );
}

// ─────────────────────────── CANLI ÖNİZLEME ───────────────────────────

function LivePreview({ draft, finalScores, scoresComplete, preview }: { draft: Draft; finalScores: AbilityScores; scoresComplete: boolean; preview: ReturnType<typeof previewCharacter> | null }) {
  const sp = SPECIES[draft.speciesKey];
  const cls = CLASSES[draft.classKey];
  const bg = BACKGROUNDS[draft.backgroundKey];
  const hp = cls && scoresComplete ? maxHitPoints(cls.hitDie, 1, abilityModifier(finalScores.con), sp?.hpPerLevel ?? 0) : null;
  return (
    <aside className="xl:sticky xl:top-6 xl:self-start">
      <div className="parchment p-5">
        <p className="font-display text-[10px] uppercase tracking-[0.3em] text-[#7a5a2e]">Karakter Kâğıdı</p>
        <h3 className="font-display mt-1 truncate text-2xl font-semibold text-[#2b1a0e]">{draft.name || "İsimsiz Kahraman"}</h3>
        <p className="font-prose text-lg italic text-[#5a4026]">
          {[sp?.name, cls?.name, bg?.name].filter(Boolean).join(" · ") || "Kaderi henüz yazılmadı"}
        </p>
        <div className="my-4 h-px bg-[#b89c68]/60" />
        <div className="grid grid-cols-3 gap-2">
          {ABILITIES.map((a) => (
            <div key={a} className="rounded border border-[#b89c68]/70 bg-white/20 px-1 py-2 text-center">
              <p className="text-[9px] font-semibold tracking-widest text-[#7a5a2e]">{ABILITY_INFO[a].short}</p>
              <p className="font-display text-xl text-[#2b1a0e]">{draft.baseScores[a] ? finalScores[a] : "–"}</p>
              <p className="text-[11px] text-[#5a4026]">{draft.baseScores[a] ? formatModifier(abilityModifier(finalScores[a])) : ""}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <PreviewStat label="CP" value={hp ?? "–"} />
          <PreviewStat label="ZS" value={preview?.ok ? preview.sheet.armorClass : "–"} />
          <PreviewStat label="Hız" value={sp ? `${draft.speciesOption && sp.options?.choices.find((c) => c.key === draft.speciesOption)?.speed || sp.speed}` : "–"} />
        </div>
        {cls && (
          <p className="mt-4 text-xs text-[#5a4026]">
            Can zarı d{cls.hitDie} · Kurtarmalar: {cls.savingThrows.map((a) => ABILITY_INFO[a].tr).join(", ")}
          </p>
        )}
        {preview?.ok && preview.sheet.spellcasting && (
          <p className="mt-1 text-xs text-[#5a4026]">Büyü KS {preview.sheet.spellcasting.saveDc} · Saldırı {formatModifier(preview.sheet.spellcasting.attackBonus)}</p>
        )}
      </div>
      <p className="mt-3 text-center text-[11px] text-text-faint">Taslak bu tarayıcıda otomatik saklanır. Kesin değerleri sunucu hesaplar.</p>
    </aside>
  );
}

function PreviewStat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-full border border-[#b89c68] bg-white/25 py-1.5">
      <p className="text-[9px] font-semibold tracking-widest text-[#7a5a2e]">{label}</p>
      <p className="font-display text-lg text-[#2b1a0e]">{value}</p>
    </div>
  );
}
