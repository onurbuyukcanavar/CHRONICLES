"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Backpack, BedDouble, Coffee, Dices, Flame, Heart, HeartCrack, IdCard, Printer, ScrollText, Shield, Sparkles, Star, Swords, Trash2, TrendingUp, Wand2, Zap,
} from "lucide-react";
import clsx from "clsx";
import type { DiceRoll, Item, Spell } from "@prisma/client";
import type { FullCharacter } from "@/server/characters";
import type { ComputedSheet } from "@/engine/sheet";
import { ABILITIES, ABILITY_INFO, ALIGNMENTS, ALL_LANGUAGES, CONDITIONS, DAMAGE_TYPES, SKILLS, SPELL_SCHOOLS, TOOLS, type Ability, type Skill } from "@/content/srd/core";
import { choicesForLevel, SELECTABLE_LANGUAGES } from "@/engine/choices";
import { CLASSES } from "@/content/srd/classes";
import { SPECIES } from "@/content/srd/species";
import { BACKGROUNDS } from "@/content/srd/backgrounds";
import { ITEM_CATEGORY_LABELS, MASTERY_PROPERTIES, WEAPON_PROPERTIES } from "@/content/srd/equipment";
import { formatModifier } from "@/engine/dice";
import { levelForXp } from "@/engine/rules";
import { Badge, Button, ButtonLink, Field, Input, Meter, Panel, PanelTitle, Select, Textarea } from "@/components/ui";
import { CharacterSketch } from "@/components/sketch/CharacterSketch";

type Props = {
  character: FullCharacter;
  sheet: ComputedSheet;
  classSpells: Spell[];
  catalog: Pick<Item, "id" | "name" | "nameEn" | "category">[];
  rolls: DiceRoll[];
};

type Toast = { tone: "ok" | "error" | "roll"; text: string; sub?: string } | null;

const TABS = [
  { key: "core", label: "Genel", icon: ScrollText },
  { key: "combat", label: "Savaş", icon: Swords },
  { key: "spells", label: "Büyüler", icon: Sparkles },
  { key: "inventory", label: "Envanter", icon: Backpack },
  { key: "features", label: "Özellikler", icon: Star },
  { key: "story", label: "Hikâye", icon: Wand2 },
] as const;

export function CharacterSheet({ character: c, sheet, classSpells, catalog, rolls }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("core");
  const [toast, setToast] = useState<Toast>(null);
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [levelOpen, setLevelOpen] = useState(false);

  const primary = c.classes[0];
  const cls = CLASSES[primary?.classKey ?? ""];
  const species = SPECIES[c.speciesKey];
  const subclass = cls?.subclasses.find((s) => s.key === primary?.subclassKey);
  const canLevel = levelForXp(c.xp) > c.level && c.level < 20;
  const working = busy || pending;

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/characters/${c.id}/actions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!res.ok) {
        setToast({ tone: "error", text: json.error ?? "İşlem başarısız", sub: Array.isArray(json.details) ? json.details.join(" · ") : undefined });
        return false;
      }
      setToast({ tone: "ok", text: json.message, sub: json.events?.join(" · ") });
      startTransition(() => router.refresh());
      return true;
    } catch {
      setToast({ tone: "error", text: "Sunucuya ulaşılamadı" });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function roll(notation: string, reason: string, rollType = "check", advantage: "none" | "advantage" | "disadvantage" = "none") {
    setBusy(true);
    try {
      const res = await fetch("/api/dice/roll", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ notation, reason, rollType, advantage, characterId: c.id }) });
      const json = await res.json();
      if (!res.ok) return setToast({ tone: "error", text: json.error });
      const r = json.roll as DiceRoll;
      const parts = (r.rolls as { die: number; results: number[]; kept: number[] }[]).map((t) => `d${Math.abs(t.die)}[${t.results.join(",")}]`).join(" ");
      const nat = r.natural === 20 ? " — DOĞAL 20!" : r.natural === 1 ? " — doğal 1" : "";
      setToast({ tone: "roll", text: `${reason}: ${r.total}${nat}`, sub: `${parts} ${r.modifier ? formatModifier(r.modifier) : ""}` });
      startTransition(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="print:text-black">
      {/* ─── Başlık ─── */}
      <header className="panel panel-ornate mb-6 p-5 sm:p-6 animate-rise">
        <div className="flex flex-col gap-5 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="w-28 shrink-0 overflow-hidden rounded-xl border border-gold-dim/60 shadow-[0_0_30px_-10px_rgba(201,164,92,0.6)] print:border-black">
            <CharacterSketch character={{ ...c, classKey: primary?.classKey }} detail className="block h-auto w-full" />
          </div>
          <div className="min-w-[14rem] flex-1">
            <h1 className="font-display text-gilded break-words text-3xl font-semibold">{c.name}</h1>
            <p className="text-text-muted">
              {species?.name}{c.speciesOption && species?.options ? ` (${species.options.choices.find((o) => o.key === c.speciesOption)?.name})` : ""} · {cls?.name} {c.level}
              {subclass ? ` · ${subclass.name}` : ""} · {BACKGROUNDS[c.backgroundKey]?.name}
              {c.alignment ? ` · ${ALIGNMENTS[c.alignment as keyof typeof ALIGNMENTS] ?? c.alignment}` : ""}
            </p>
            <div className="mt-3 max-w-md">
              <div className="mb-1 flex justify-between text-xs text-text-muted">
                <span>XP {c.xp.toLocaleString("tr")}</span>
                <span>{sheet.nextLevelXp ? `Sonraki seviye: ${sheet.nextLevelXp.toLocaleString("tr")}` : "Azami seviye"}</span>
              </div>
              <Meter value={c.xp} max={sheet.nextLevelXp ?? c.xp} tone="gold" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <XpControl onAdd={(n) => act({ type: "xp", amount: n })} disabled={working} />
            {canLevel && <Button onClick={() => setLevelOpen(true)}><TrendingUp size={16} />Seviye Atla</Button>}
            <Button variant="secondary" onClick={() => window.print()} title="Yazdır veya PDF olarak kaydet" aria-label="Yazdır veya PDF olarak kaydet"><Printer size={16} /></Button>
            <ButtonLink href={`/characters/${c.id}/kart`} variant="secondary" title="Portreli karakter kartı (yazdır / PNG)"><IdCard size={16} /> Kart</ButtonLink>
          </div>
        </div>
      </header>

      {/* ─── Temel istatistikler ─── */}
      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <BigStat icon={<Shield size={14} />} label="Zırh Sınıfı" value={sheet.armorClass} sub={sheet.acFormula} />
        <BigStat label="İnisiyatif" value={formatModifier(sheet.initiative)} onClick={() => roll(`1d20${formatModifier(sheet.initiative)}`, "İnisiyatif", "initiative")} />
        <BigStat label="Hız" value={`${sheet.speed} ft`} sub={sheet.darkvision ? `Karanlık görüş ${sheet.darkvision} ft` : undefined} />
        <BigStat label="Yeterlilik" value={formatModifier(sheet.proficiencyBonus)} />
        <BigStat label="Pasif Algı" value={sheet.passivePerception} />
        <button
          onClick={() => act({ type: "inspiration", value: !c.heroicInspiration })}
          className={clsx("panel flex flex-col items-center justify-center px-3 py-3 text-center transition-colors", c.heroicInspiration ? "border-gold text-gold-bright" : "text-text-faint hover:text-text-muted")}
          title="Kahramanca İlham: bir d20 Testini yeniden atmanı sağlar"
        >
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em]">İlham</span>
          <Star size={26} className={clsx("mt-1", c.heroicInspiration && "fill-gold")} />
        </button>
      </section>

      {sheet.warnings.length > 0 && (
        <div className="mb-6 rounded-lg border border-ember/40 bg-ember/5 px-4 py-3 text-sm text-ember">
          {sheet.warnings.map((w) => <p key={w}>⚠ {w}</p>)}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          <HealthPanel c={c} hitDie={sheet.hitDie} act={act} disabled={working} />

          {/* Sekmeler */}
          <div className="mb-4 mt-6 flex gap-1 overflow-x-auto border-b border-line print:hidden" role="tablist">
            {TABS.map(({ key, label, icon: Icon }) => (
              <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
                className={clsx("-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm transition-colors", tab === key ? "border-gold text-gold-bright" : "border-transparent text-text-muted hover:text-parchment")}>
                <Icon size={15} />{label}
              </button>
            ))}
          </div>

          {/* Tüm sekmeler DOM'da; ekranda yalnızca seçili olan görünür, yazdırmada hepsi basılır */}
          {TABS.map(({ key, label }) => (
            <section key={key} role="tabpanel" aria-label={label} hidden={tab !== key} className={clsx("print:mb-6", tab === key && "animate-fade-in")}>
              <h2 className="font-display mb-3 hidden text-lg print:block">{label}</h2>
              {key === "core" && <CoreTab c={c} sheet={sheet} roll={roll} />}
              {key === "combat" && <CombatTab c={c} sheet={sheet} roll={roll} act={act} />}
              {key === "spells" && <SpellsTab c={c} sheet={sheet} classSpells={classSpells} act={act} roll={roll} />}
              {key === "inventory" && <InventoryTab c={c} sheet={sheet} catalog={catalog} act={act} />}
              {key === "features" && <FeaturesTab c={c} act={act} />}
              {key === "story" && <StoryTab c={c} onSaved={(m) => { setToast({ tone: "ok", text: m }); router.refresh(); }} />}
            </section>
          ))}
        </div>

        <aside className="space-y-4 print:hidden">
          <RestPanel c={c} act={act} disabled={working} />
          <Panel className="p-4">
            <PanelTitle icon={<Dices size={14} />}>Zar Geçmişi</PanelTitle>
            {rolls.length === 0 ? (
              <p className="text-sm text-text-faint">Henüz atış yok. Bir beceriye veya saldırıya tıklayarak at.</p>
            ) : (
              <ul className="space-y-2">
                {rolls.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate text-text-muted">{r.reason ?? r.notation}</span>
                    <span className={clsx("font-display shrink-0 text-base", r.natural === 20 ? "text-gold-bright" : r.natural === 1 ? "text-danger" : "text-parchment")}>{r.total}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </aside>
      </div>

      {levelOpen && cls && <LevelUpDialog c={c} onClose={() => setLevelOpen(false)} onSubmit={async (b) => { if (await act({ type: "levelUp", ...b })) setLevelOpen(false); }} />}

      {toast && (
        <div role="status" className={clsx(
          "fixed bottom-5 left-1/2 z-50 w-[min(92vw,440px)] -translate-x-1/2 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur animate-rise print:hidden",
          toast.tone === "error" ? "border-bordo-bright/60 bg-bordo/80 text-parchment" : toast.tone === "roll" ? "border-gold/60 bg-surface-3/95 text-gold-bright" : "border-emerald/50 bg-surface-3/95 text-parchment",
        )} onClick={() => setToast(null)}>
          <p className={clsx("font-medium", toast.tone === "roll" && "font-display text-lg")}>{toast.text}</p>
          {toast.sub && <p className="mt-0.5 text-xs opacity-75">{toast.sub}</p>}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────── PARÇALAR ───────────────────────────

type Act = (b: Record<string, unknown>) => Promise<boolean>;
type Roll = (notation: string, reason: string, rollType?: string, advantage?: "none" | "advantage" | "disadvantage") => void;

function BigStat({ label, value, sub, icon, onClick }: { label: string; value: React.ReactNode; sub?: string; icon?: React.ReactNode; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={clsx("panel flex flex-col items-center justify-center px-3 py-3 text-center", onClick && "transition-colors hover:border-gold-dim")} title={onClick ? "Atmak için tıkla" : sub}>
      <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-text-muted">{icon}{label}</span>
      <span className="font-display mt-1 text-2xl text-parchment">{value}</span>
      {sub && <span className="mt-0.5 line-clamp-1 text-[10px] text-text-faint">{sub}</span>}
    </Tag>
  );
}

function XpControl({ onAdd, disabled }: { onAdd: (n: number) => void; disabled: boolean }) {
  const [v, setV] = useState("");
  return (
    <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); const n = parseInt(v, 10); if (n) { onAdd(n); setV(""); } }}>
      <Input value={v} onChange={(e) => setV(e.target.value.replace(/[^\d-]/g, ""))} placeholder="+XP" className="w-20 py-1.5" aria-label="XP ekle" />
      <Button type="submit" variant="secondary" disabled={disabled || !v}>Ekle</Button>
    </form>
  );
}

function HealthPanel({ c, hitDie, act, disabled }: { c: FullCharacter; hitDie: number; act: Act; disabled: boolean }) {
  const [amount, setAmount] = useState("");
  const [dtype, setDtype] = useState("");
  const n = parseInt(amount, 10);
  const down = c.currentHp === 0;
  const dead = c.deathSaveFailures >= 3;
  return (
    <Panel ornate className="p-5">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex-1">
          <div className="flex items-baseline gap-2">
            <Heart size={18} className={down ? "text-danger" : "text-bordo-bright"} />
            <span className="font-display text-4xl text-parchment">{c.currentHp}</span>
            <span className="text-lg text-text-muted">/ {c.maxHp}</span>
            {c.tempHp > 0 && <Badge tone="arcane">+{c.tempHp} geçici</Badge>}
          </div>
          <Meter value={c.currentHp} max={c.maxHp} className="mt-2 h-2.5" />
          <p className="mt-2 text-xs text-text-faint">Can zarı: {c.level - c.hitDiceSpent}/{c.level} × d{hitDie}</p>
        </div>
        <form className="flex flex-wrap items-end gap-2 print:hidden" onSubmit={(e) => e.preventDefault()}>
          <Input value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="Miktar" className="w-24" aria-label="Miktar" inputMode="numeric" />
          <Select value={dtype} onChange={(e) => setDtype(e.target.value)} className="w-36" aria-label="Hasar türü">
            <option value="">Hasar türü…</option>
            {Object.entries(DAMAGE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Button variant="danger" disabled={disabled || !n} onClick={() => act({ type: "damage", amount: n, damageType: dtype || undefined }).then((ok) => ok && setAmount(""))}><HeartCrack size={15} />Hasar</Button>
          <Button variant="secondary" disabled={disabled || !n} onClick={() => act({ type: "heal", amount: n }).then((ok) => ok && setAmount(""))}><Heart size={15} />İyileş</Button>
          <Button variant="ghost" disabled={disabled || !n} onClick={() => act({ type: "tempHp", amount: n }).then((ok) => ok && setAmount(""))}>Geçici</Button>
        </form>
      </div>
      {down && (
        <div className="mt-5 flex flex-col gap-3 rounded-lg border border-danger/40 bg-danger/5 p-4 sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="font-display text-danger">{dead ? "Karakter öldü" : "Bilinçsiz — Ölüm Kurtarmaları"}</p>
            <div className="mt-2 flex gap-6 text-sm">
              <Pips label="Başarı" filled={c.deathSaveSuccesses} total={3} tone="emerald" />
              <Pips label="Başarısızlık" filled={c.deathSaveFailures} total={3} tone="danger" />
            </div>
          </div>
          {!dead && <Button onClick={() => act({ type: "deathSave" })} disabled={disabled}><Dices size={16} />Ölüm Kurtarması At</Button>}
        </div>
      )}
    </Panel>
  );
}

function Pips({ label, filled, total, tone }: { label: string; filled: number; total: number; tone: "emerald" | "danger" | "gold" | "arcane" }) {
  const color = { emerald: "bg-emerald", danger: "bg-danger", gold: "bg-gold", arcane: "bg-arcane" }[tone];
  return (
    <span className="flex items-center gap-2">
      <span className="text-text-muted">{label}</span>
      {Array.from({ length: total }, (_, i) => <span key={i} className={clsx("h-3 w-3 rotate-45 border border-line-strong", i < filled && color)} />)}
    </span>
  );
}

function RestPanel({ c, act, disabled }: { c: FullCharacter; act: Act; disabled: boolean }) {
  const available = c.level - c.hitDiceSpent;
  const [dice, setDice] = useState(available > 0 && c.currentHp < c.maxHp ? 1 : 0);
  return (
    <Panel className="p-4">
      <PanelTitle icon={<BedDouble size={14} />}>Dinlenme</PanelTitle>
      <div className="space-y-3">
        <div className="flex items-end gap-2">
          <Field label="Can zarı" className="w-24">
            <Select value={dice} onChange={(e) => setDice(Number(e.target.value))}>
              {Array.from({ length: available + 1 }, (_, i) => <option key={i} value={i}>{i}</option>)}
            </Select>
          </Field>
          <Button variant="secondary" className="flex-1" disabled={disabled} onClick={() => act({ type: "shortRest", hitDice: dice })}><Coffee size={15} />Kısa Dinlenme</Button>
        </div>
        <Button variant="secondary" className="w-full" disabled={disabled} onClick={() => confirm("Uzun dinlenme (8 saat) yapılsın mı?") && act({ type: "longRest" })}><BedDouble size={15} />Uzun Dinlenme</Button>
      </div>
    </Panel>
  );
}

function CoreTab({ c, sheet, roll }: { c: FullCharacter; sheet: ComputedSheet; roll: Roll }) {
  const langs = c.proficiencies.filter((p) => p.type === "language").map((p) => ALL_LANGUAGES[p.key] ?? p.key);
  const tools = c.proficiencies.filter((p) => p.type === "tool").map((p) => TOOLS[p.key as keyof typeof TOOLS] ?? p.key);
  const weapons = c.proficiencies.filter((p) => p.type === "weapon").map((p) => ({ simple: "Basit silahlar", martial: "Savaş silahları", "martial-light": "Hafif savaş silahları", "martial-finesse-light": "Zarif/hafif savaş silahları" })[p.key] ?? p.key);
  const armor = c.proficiencies.filter((p) => p.type === "armor").map((p) => ({ light: "Hafif zırh", medium: "Orta zırh", heavy: "Ağır zırh", shield: "Kalkan" })[p.key] ?? p.key);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {ABILITIES.map((a) => {
          const save = sheet.savingThrows.find((s) => s.ability === a)!;
          return (
            <div key={a} className="panel p-3 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-text-muted" title={ABILITY_INFO[a].tr}>
                <span className="2xl:hidden">{ABILITY_INFO[a].short}</span>
                <span className="hidden 2xl:inline">{ABILITY_INFO[a].tr}</span>
              </p>
              <button onClick={() => roll(`1d20${formatModifier(sheet.mods[a])}`, `${ABILITY_INFO[a].tr} kontrolü`)} className="font-display mt-1 block w-full text-3xl text-gold-bright hover:text-parchment" title="Yetenek kontrolü at">
                {formatModifier(sheet.mods[a])}
              </button>
              <p className="text-sm text-text-faint">{sheet.scores[a]}</p>
              <button onClick={() => roll(`1d20${formatModifier(save.modifier)}`, `${ABILITY_INFO[a].tr} kurtarması`, "save")}
                className={clsx("mt-2 w-full rounded border px-1 py-0.5 text-[11px]", save.proficient ? "border-gold-dim/60 text-gold" : "border-line text-text-muted", "hover:border-gold")}>
                Kurtarma {formatModifier(save.modifier)}
              </button>
            </div>
          );
        })}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Panel className="p-4">
          <PanelTitle>Beceriler</PanelTitle>
          <ul className="divide-y divide-line/60">
            {sheet.skills.map((s) => (
              <li key={s.key}>
                <button onClick={() => roll(`1d20${formatModifier(s.modifier)}`, `${SKILLS[s.key].tr} kontrolü`)} className="flex w-full items-center gap-2 py-1.5 text-left text-sm hover:text-gold-bright">
                  <span className={clsx("h-2 w-2 rotate-45 border", s.expertise ? "border-gold bg-gold" : s.proficient ? "border-gold bg-gold/50" : "border-line-strong")} />
                  <span className="flex-1">{SKILLS[s.key].tr} <span className="text-[10px] text-text-faint">{ABILITY_INFO[s.ability as Ability].short}</span></span>
                  <span className="font-display w-8 text-right">{formatModifier(s.modifier)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
        <div className="space-y-4">
          <Panel className="p-4">
            <PanelTitle>Duyular ve Savunmalar</PanelTitle>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt className="text-text-muted">Pasif Algı</dt><dd>{sheet.passivePerception}</dd>
              <dt className="text-text-muted">Pasif Sezgi</dt><dd>{sheet.passiveInsight}</dd>
              <dt className="text-text-muted">Pasif Araştırma</dt><dd>{sheet.passiveInvestigation}</dd>
              <dt className="text-text-muted">Karanlık Görüş</dt><dd>{sheet.darkvision ? `${sheet.darkvision} ft` : "—"}</dd>
              <dt className="text-text-muted">Dirençler</dt><dd>{sheet.resistances.length ? sheet.resistances.map((r) => DAMAGE_TYPES[r as keyof typeof DAMAGE_TYPES] ?? r).join(", ") : "—"}</dd>
              <dt className="text-text-muted">Boyut</dt><dd>{({ Small: "Küçük", Medium: "Orta" } as Record<string, string>)[c.size] ?? c.size}</dd>
            </dl>
          </Panel>
          <Panel className="p-4">
            <PanelTitle>Yeterlilikler</PanelTitle>
            <div className="space-y-2 text-sm">
              <p><span className="text-text-muted">Silah: </span>{weapons.join(", ") || "—"}</p>
              <p><span className="text-text-muted">Zırh: </span>{armor.join(", ") || "—"}</p>
              <p><span className="text-text-muted">Alet: </span>{tools.join(", ") || "—"}</p>
              <p><span className="text-text-muted">Diller: </span>{langs.join(", ")}</p>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}

function CombatTab({ c, sheet, roll, act }: { c: FullCharacter; sheet: ComputedSheet; roll: Roll; act: Act }) {
  const [adv, setAdv] = useState<"none" | "advantage" | "disadvantage">("none");
  const active = new Set(c.conditions.map((x) => x.condition));
  return (
    <div className="space-y-6">
      <Panel className="p-4">
        <PanelTitle icon={<Swords size={14} />} action={
          <div className="flex gap-1 text-xs">
            {([["none", "Normal"], ["advantage", "Avantaj"], ["disadvantage", "Dezavantaj"]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setAdv(k)} className={clsx("rounded-full border px-2 py-0.5", adv === k ? "border-gold text-gold-bright" : "border-line text-text-muted")}>{l}</button>
            ))}
          </div>
        }>Saldırılar</PanelTitle>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-[11px] uppercase tracking-wider text-text-faint">
              <tr><th className="pb-2">Silah</th><th className="pb-2">Saldırı</th><th className="pb-2">Hasar</th><th className="pb-2">Menzil</th><th className="pb-2">Ustalık</th></tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {sheet.attacks.map((a) => (
                <tr key={a.itemId}>
                  <td className="py-2 pr-2">
                    <p className="text-parchment">{a.name}</p>
                    <p className="text-[11px] text-text-faint">{a.properties.map((p) => WEAPON_PROPERTIES[p as keyof typeof WEAPON_PROPERTIES] ?? p).join(", ")}{!a.proficient && <span className="text-ember"> · yeterlilik yok</span>}</p>
                  </td>
                  <td className="py-2 pr-2"><button className="font-display rounded border border-line px-2 py-0.5 hover:border-gold hover:text-gold-bright" onClick={() => roll(`1d20${formatModifier(a.attackBonus)}`, `${a.name} saldırısı`, "attack", adv)}>{formatModifier(a.attackBonus)}</button></td>
                  <td className="py-2 pr-2"><button className="rounded border border-line px-2 py-0.5 hover:border-gold hover:text-gold-bright" onClick={() => roll(a.damage, `${a.name} hasarı`, "damage")}>{a.damage} <span className="text-text-faint">{DAMAGE_TYPES[a.damageType as keyof typeof DAMAGE_TYPES]}</span></button></td>
                  <td className="py-2 pr-2 text-text-muted">{a.range}</td>
                  <td className="py-2 text-xs text-text-muted" title={a.mastery ? MASTERY_PROPERTIES[a.mastery]?.description : undefined}>{a.mastery ? MASTERY_PROPERTIES[a.mastery]?.name : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-text-faint">Kritik isabette hasar zarları ikiye katlanır. Tam savaş arayüzü (inisiyatif sırası, eylem ekonomisi) Phase 2&apos;de Solo Macera ile gelir.</p>
      </Panel>
      <Panel className="p-4">
        <PanelTitle icon={<Flame size={14} />}>Durumlar (Conditions)</PanelTitle>
        <div className="grid gap-2 sm:grid-cols-2">
          {Object.entries(CONDITIONS).filter(([k]) => k !== "exhaustion").map(([k, v]) => (
            <label key={k} className={clsx("flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-sm transition-colors", active.has(k) ? "border-ember/60 bg-ember/5" : "border-line hover:border-line-strong")}>
              <input type="checkbox" checked={active.has(k)} onChange={(e) => act({ type: "condition", condition: k, active: e.target.checked })} className="mt-0.5 accent-[#d9772b]" />
              <span><span className={active.has(k) ? "text-ember" : "text-parchment"}>{v.tr}</span> <span lang="en" className="term-en text-[10px] text-text-faint">{v.en}</span><span className="block text-xs text-text-muted">{v.summary}</span></span>
            </label>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
          <span className="text-sm text-text-muted">Bitkinlik</span>
          <Select value={c.exhaustion} onChange={(e) => act({ type: "exhaustion", level: Number(e.target.value) })} className="w-24">
            {Array.from({ length: 7 }, (_, i) => <option key={i} value={i}>{i}</option>)}
          </Select>
          {c.exhaustion > 0 && <span className="text-xs text-ember">d20 Testleri {sheet.exhaustionPenalty}, hız −{c.exhaustion * 5} ft</span>}
        </div>
      </Panel>
    </div>
  );
}

function SpellsTab({ c, sheet, classSpells, act, roll }: { c: FullCharacter; sheet: ComputedSheet; classSpells: Spell[]; act: Act; roll: Roll }) {
  const cls = CLASSES[c.classes[0]?.classKey ?? ""];
  const [filter, setFilter] = useState("");
  const known = useMemo(() => new Map(c.spells.map((s) => [s.spellId + s.classKey, s])), [c.spells]);
  if (!c.spells.length && (!cls || cls.casterType === "none")) return <Panel className="p-6 text-sm text-text-muted">{cls?.name} büyü kullanmaz.</Panel>;
  const prepLimit = cls?.preparedSpells?.[c.level - 1] ?? 0;
  const prepCount = c.spells.filter((s) => s.classKey === cls?.key && s.prepared && !s.alwaysPrepared && s.spell.level > 0).length;
  const byLevel = [...c.spells].sort((a, b) => a.spell.level - b.spell.level || a.spell.name.localeCompare(b.spell.name, "tr"));
  const isWizard = cls?.key === "wizard";
  return (
    <div className="space-y-6">
      {sheet.spellcasting && (
        <div className="grid grid-cols-3 gap-3">
          <BigStat label="Büyü Yeteneği" value={ABILITY_INFO[sheet.spellcasting.ability].short} />
          <BigStat label="Kurtarma KS" value={sheet.spellcasting.saveDc} />
          <BigStat label="Büyü Saldırısı" value={formatModifier(sheet.spellcasting.attackBonus)} onClick={() => roll(`1d20${formatModifier(sheet.spellcasting!.attackBonus)}`, "Büyü saldırısı", "attack")} />
        </div>
      )}
      {c.spellSlots.length > 0 && (
        <Panel className="p-4">
          <PanelTitle icon={<Zap size={14} />}>Büyü Yuvaları</PanelTitle>
          <div className="flex flex-wrap gap-6">
            {c.spellSlots.map((s) => (
              <div key={s.id}>
                <p className="mb-1 text-xs text-text-muted">{s.slotLevel}. seviye{s.isPact ? " (Anlaşma)" : ""}</p>
                <div className="flex gap-1.5">
                  {Array.from({ length: s.max }, (_, i) => {
                    const used = i < s.used;
                    return (
                      <button key={i} onClick={() => act({ type: "slot", slotId: s.id, delta: used ? -1 : 1 })} title={used ? "Geri kazan" : "Harca"} aria-label={`${s.slotLevel}. seviye${s.isPact ? " anlaşma" : ""} yuvası ${i + 1}: ${used ? "harcanmış, geri kazan" : "dolu, harca"}`}
                        className={clsx("h-5 w-5 rotate-45 border transition-colors", used ? "border-line-strong bg-night" : "border-arcane bg-arcane/60 shadow-[0_0_8px_rgba(127,143,224,0.5)]")} />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}
      <Panel className="p-4">
        <PanelTitle icon={<Sparkles size={14} />} action={cls && cls.casterType !== "none" ? <span className="text-xs text-text-muted">Hazırlanan: {prepCount}/{prepLimit}</span> : null}>Bilinen ve Hazırlanan Büyüler</PanelTitle>
        <ul className="divide-y divide-line/60">
          {byLevel.map((cs) => (
            <li key={cs.id} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-start sm:gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-parchment">
                  {cs.spell.name} <span lang="en" className="term-en text-[10px] text-text-faint">{cs.spell.nameEn}</span>
                  <span className="ml-2 text-xs text-text-muted">{cs.spell.level === 0 ? "Cantrip" : `${cs.spell.level}. sv`} · {SPELL_SCHOOLS[cs.spell.school as keyof typeof SPELL_SCHOOLS]?.split(" (")[0]}</span>
                </p>
                <p className="text-xs text-text-muted">{cs.spell.castingTime} · {cs.spell.range} · {cs.spell.components} · {cs.spell.duration}{cs.spell.concentration ? " · Konsantrasyon" : ""}</p>
                <p className="mt-1 text-xs text-text-faint">{cs.spell.description}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                {cs.alwaysPrepared ? <Badge tone="arcane">{cs.source === "class" ? "Bilinen" : cs.source === "species" ? "Tür" : cs.source === "feat" ? "Özellik" : "Her zaman"}</Badge> : (
                  <button onClick={() => act({ type: "prepareSpell", spellId: cs.spellId, prepared: !cs.prepared })}
                    className={clsx("rounded-full border px-2 py-0.5 text-[11px]", cs.prepared ? "border-arcane text-arcane" : "border-line text-text-muted hover:border-line-strong")}>
                    {cs.prepared ? "Hazır" : isWizard ? "Kitapta" : "Hazırla"}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Panel>
      {cls && cls.casterType !== "none" && (
        <Panel className="p-4">
          <PanelTitle action={<Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Ara…" className="w-40 py-1 text-sm" />}>{cls.name} Büyü Listesi</PanelTitle>
          <ul className="grid gap-2 sm:grid-cols-2">
            {classSpells.filter((s) => !filter || s.name.toLocaleLowerCase("tr").includes(filter.toLocaleLowerCase("tr")) || s.nameEn?.toLowerCase().includes(filter.toLowerCase())).map((s) => {
              const own = known.get(s.id + cls.key);
              return (
                <li key={s.id} className="flex items-center justify-between gap-2 rounded-lg border border-line p-2.5 text-sm">
                  <span className="min-w-0"><span className="text-parchment">{s.name}</span> <span className="text-xs text-text-faint">{s.level === 0 ? "Cantrip" : `${s.level}. sv`}</span></span>
                  {own ? <Badge tone="arcane">{own.prepared ? "Hazır" : "Kitapta"}</Badge> : isWizard && s.level > 0 ? (
                    <Button variant="ghost" className="px-2 py-0.5 text-xs" onClick={() => act({ type: "addToSpellbook", spellId: s.id })}>Kitaba yaz</Button>
                  ) : (
                    <Button variant="ghost" className="px-2 py-0.5 text-xs" onClick={() => act({ type: "prepareSpell", spellId: s.id, prepared: true })}>{s.level === 0 ? "Öğren" : "Hazırla"}</Button>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
    </div>
  );
}

function InventoryTab({ c, sheet, catalog, act }: { c: FullCharacter; sheet: ComputedSheet; catalog: Props["catalog"]; act: Act }) {
  const [addId, setAddId] = useState("");
  const [qty, setQty] = useState(1);
  const [coin, setCoin] = useState({ cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 });
  const grouped = useMemo(() => {
    const g: Record<string, Props["catalog"]> = {};
    for (const it of catalog) (g[it.category] ??= []).push(it);
    return g;
  }, [catalog]);
  return (
    <div className="space-y-6">
      <Panel className="p-4">
        <PanelTitle icon={<Backpack size={14} />} action={<span className={clsx("text-xs", sheet.totalWeight > sheet.capacity ? "text-danger" : "text-text-muted")}>{sheet.totalWeight} / {sheet.capacity} lb</span>}>Envanter</PanelTitle>
        <ul className="divide-y divide-line/60">
          {c.inventory.map((i) => {
            const it = i.item;
            const equippable = it && ["weapon", "armor", "shield", "magic"].includes(it.category);
            return (
              <li key={i.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className={i.equipped ? "text-gold-bright" : "text-parchment"}>{it?.name ?? i.customName}</span>
                  {i.quantity > 1 && <span className="text-text-muted"> ×{i.quantity}</span>}
                  <span className="ml-2 text-[11px] text-text-faint">{ITEM_CATEGORY_LABELS[it?.category ?? ""] ?? ""}{it?.baseAc ? ` · ZS ${it.armorCategory === "shield" ? "+" : ""}${it.baseAc}` : ""}{it?.damageDice ? ` · ${it.damageDice}` : ""}</span>
                </span>
                {equippable && (
                  <button onClick={() => act({ type: "equip", inventoryId: i.id, equipped: !i.equipped })} className={clsx("rounded-full border px-2 py-0.5 text-[11px]", i.equipped ? "border-gold text-gold-bright" : "border-line text-text-muted hover:border-line-strong")}>
                    {i.equipped ? "Kuşanıldı" : "Kuşan"}
                  </button>
                )}
                {it?.requiresAttunement && (
                  <button onClick={() => act({ type: "attune", inventoryId: i.id, attuned: !i.attuned })} className={clsx("rounded-full border px-2 py-0.5 text-[11px]", i.attuned ? "border-arcane text-arcane" : "border-line text-text-muted")}>
                    {i.attuned ? "Bağlı" : "Bağlan"}
                  </button>
                )}
                <button onClick={() => act({ type: "removeItem", inventoryId: i.id, quantity: 1 })} className="rounded p-1 text-text-faint hover:text-danger" title="Bir adet çıkar" aria-label="Bir adet çıkar"><Trash2 size={14} /></button>
              </li>
            );
          })}
        </ul>
        <form className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); if (addId) act({ type: "addItem", itemId: addId, quantity: qty }).then((ok) => ok && setAddId("")); }}>
          <Select value={addId} onChange={(e) => setAddId(e.target.value)} className="min-w-0 flex-1" aria-label="Eklenecek eşya">
            <option value="">Katalogdan eşya ekle…</option>
            {Object.entries(grouped).map(([cat, items]) => (
              <optgroup key={cat} label={ITEM_CATEGORY_LABELS[cat] ?? cat}>{items.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}</optgroup>
            ))}
          </Select>
          <Input type="number" min={1} max={999} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} className="w-20" aria-label="Adet" />
          <Button type="submit" variant="secondary" disabled={!addId}>Ekle</Button>
        </form>
      </Panel>
      <Panel className="p-4">
        <PanelTitle>Kese</PanelTitle>
        <div className="grid grid-cols-5 gap-2 text-center">
          {(["pp", "gp", "ep", "sp", "cp"] as const).map((k) => (
            <div key={k}>
              <p className="text-[10px] uppercase tracking-widest text-text-muted">{{ pp: "Platin", gp: "Altın", ep: "Elektrum", sp: "Gümüş", cp: "Bakır" }[k]}</p>
              <p className="font-display text-xl text-gold-bright">{c[k]}</p>
              <Input type="number" value={coin[k] || ""} onChange={(e) => setCoin({ ...coin, [k]: parseInt(e.target.value, 10) || 0 })} className="mt-1 px-1 py-1 text-center text-xs" placeholder="±" aria-label={`${k} değişimi`} />
            </div>
          ))}
        </div>
        <Button variant="secondary" className="mt-3 w-full" disabled={!Object.values(coin).some(Boolean)} onClick={() => act({ type: "coins", ...coin }).then((ok) => ok && setCoin({ cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }))}>Keseyi Güncelle</Button>
      </Panel>
    </div>
  );
}

function FeaturesTab({ c, act }: { c: FullCharacter; act: Act }) {
  const groups: Record<string, string> = { class: "Sınıf", subclass: "Alt Sınıf", species: "Tür", feat: "Özellikler (Feats)", background: "Geçmiş" };
  return (
    <div className="space-y-6">
      {Object.entries(groups).map(([type, label]) => {
        const list = c.features.filter((f) => f.sourceType === type);
        if (!list.length) return null;
        return (
          <Panel key={type} className="p-4">
            <PanelTitle>{label}</PanelTitle>
            <ul className="space-y-3">
              {list.map((f) => (
                <li key={f.id} className="text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-parchment">{f.name}</span>
                    {f.levelGained > 1 && <Badge>Sv. {f.levelGained}</Badge>}
                    {f.usesMax != null && f.usesMax > 0 && (
                      <span className="ml-auto flex items-center gap-1">
                        {Array.from({ length: f.usesMax }, (_, i) => {
                          const used = i < f.usesSpent;
                          return <button key={i} onClick={() => act({ type: "feature", featureId: f.id, delta: used ? -1 : 1 })} className={clsx("h-3.5 w-3.5 rotate-45 border", used ? "border-line-strong" : "border-gold bg-gold/70")} title={used ? "Geri kazan" : "Kullan"} />;
                        })}
                        <span className="ml-1 text-[10px] text-text-faint">{f.recharge === "short" ? "kısa/uzun" : f.recharge === "long" ? "uzun" : ""}</span>
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-text-muted">{f.description}</p>
                </li>
              ))}
            </ul>
          </Panel>
        );
      })}
    </div>
  );
}

function StoryTab({ c, onSaved }: { c: FullCharacter; onSaved: (m: string) => void }) {
  const fields = [
    ["appearance", "Görünüş"], ["personalityTraits", "Kişilik"], ["ideals", "İdealler"], ["bonds", "Bağlılıklar"], ["flaws", "Kusurlar"],
    ["motivations", "Motivasyonlar"], ["fears", "Korkular"], ["family", "Aile"], ["relationships", "İlişkiler"], ["goals", "Hedefler"], ["backstory", "Hikâye"],
  ] as const;
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(fields.map(([k]) => [k, (c[k] as string | null) ?? ""])));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function save() {
    setSaving(true);
    setErr(null);
    const res = await fetch(`/api/characters/${c.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, v || null]))) });
    setSaving(false);
    if (res.ok) onSaved("Hikâye kaydedildi");
    else setErr((await res.json()).error ?? "Kaydedilemedi");
  }
  return (
    <Panel className="p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(([k, label]) => (
          <Field key={k} label={label} className={k === "backstory" || k === "appearance" ? "sm:col-span-2" : undefined}>
            <Textarea value={vals[k]} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} className={k === "backstory" ? "min-h-48 font-prose text-lg" : "min-h-20"} />
          </Field>
        ))}
      </div>
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
      <Button className="mt-4" onClick={save} disabled={saving}>{saving ? "Kaydediliyor…" : "Kaydet"}</Button>
    </Panel>
  );
}

function LevelUpDialog({ c, onClose, onSubmit }: { c: FullCharacter; onClose: () => void; onSubmit: (b: { subclassKey?: string; asi?: Record<string, number>; expertise?: Skill[]; languages?: string[] }) => void }) {
  const primary = c.classes[0];
  const cls = CLASSES[primary.classKey];
  const next = c.level + 1;
  const needsSub = next === 3 && !primary.subclassKey;
  const needsAsi = cls.features.some((f) => f.level === next && f.key.startsWith("asi-"));
  const newFeatures = cls.features.filter((f) => f.level === next && f.key !== "subclass" && !f.key.startsWith("asi-"));
  const [sub, setSub] = useState(cls.subclasses[0]?.key ?? "");
  const [a1, setA1] = useState<Ability | "">("");
  const [a2, setA2] = useState<Ability | "">("");
  const asi: Record<string, number> = {};
  if (a1) asi[a1] = (asi[a1] ?? 0) + 1;
  if (a2) asi[a2] = (asi[a2] ?? 0) + 1;
  const skillProfs = c.proficiencies.filter((p) => p.type === "skill");
  const choices = choicesForLevel(cls, next, skillProfs.map((p) => p.key as Skill), skillProfs.filter((p) => p.expertise).map((p) => p.key as Skill));
  const knownLangs = c.proficiencies.filter((p) => p.type === "language").map((p) => p.key);
  const [expertise, setExpertise] = useState<Skill[]>([]);
  const [langs, setLangs] = useState<string[]>([]);
  const toggle = <T,>(list: T[], v: T, max: number) => (list.includes(v) ? list.filter((x) => x !== v) : list.length < max ? [...list, v] : list);
  const ready = (!needsSub || sub) && (!needsAsi || (a1 && a2))
    && (!choices.expertise || expertise.length === choices.expertise.count) && langs.length === choices.languages;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/80 p-4 backdrop-blur-sm animate-fade-in" role="dialog" aria-modal="true">
      <div className="panel panel-ornate w-full max-w-lg p-6 animate-rise">
        <h2 className="font-display text-gilded text-2xl">{next}. Seviye</h2>
        <p className="mt-1 text-sm text-text-muted">Can puanı sabit ortalamayla artar (d{cls.hitDie} → {cls.hitDie / 2 + 1} + Day).</p>
        {newFeatures.length > 0 && (
          <ul className="mt-4 space-y-1.5 text-sm">{newFeatures.map((f) => <li key={f.key}><span className="text-gold">{f.name}</span> — <span className="text-text-muted">{f.description}</span></li>)}</ul>
        )}
        {needsSub && (
          <Field label="Alt sınıf" className="mt-5">
            <Select value={sub} onChange={(e) => setSub(e.target.value)}>
              {cls.subclasses.map((s) => <option key={s.key} value={s.key}>{s.name} ({s.nameEn})</option>)}
            </Select>
            <p className="mt-1 text-xs text-text-faint">{cls.subclasses.find((s) => s.key === sub)?.description}</p>
          </Field>
        )}
        {needsAsi && (
          <div className="mt-5">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Yetenek Puanı Artışı (+1 / +1 veya aynı yeteneğe +2)</p>
            <div className="grid grid-cols-2 gap-2">
              {[a1, a2].map((v, i) => (
                <Select key={i} value={v} onChange={(e) => (i === 0 ? setA1 : setA2)(e.target.value as Ability)}>
                  <option value="">+1 …</option>
                  {ABILITIES.map((a) => <option key={a} value={a}>{ABILITY_INFO[a].tr}</option>)}
                </Select>
              ))}
            </div>
          </div>
        )}
        {choices.expertise && (
          <div className="mt-5">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Uzmanlık ({expertise.length}/{choices.expertise.count})</p>
            {choices.expertise.from.length === 0 ? (
              <p className="text-sm text-ember">Uzmanlık seçebileceğin uygun bir beceri yok.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {choices.expertise.from.map((s) => (
                  <button key={s} type="button" aria-pressed={expertise.includes(s)} onClick={() => setExpertise(toggle(expertise, s, choices.expertise!.count))}
                    className={clsx("rounded-full border px-3 py-1 text-xs", expertise.includes(s) ? "border-gold bg-gold/15 text-gold-bright" : "border-line text-text-muted hover:border-line-strong")}>
                    {SKILLS[s].tr}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {choices.languages > 0 && (
          <div className="mt-5">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-muted">Ek diller ({langs.length}/{choices.languages})</p>
            <div className="flex flex-wrap gap-1.5">
              {SELECTABLE_LANGUAGES.filter((l) => !knownLangs.includes(l)).map((l) => (
                <button key={l} type="button" aria-pressed={langs.includes(l)} onClick={() => setLangs(toggle(langs, l, choices.languages))}
                  className={clsx("rounded-full border px-3 py-1 text-xs", langs.includes(l) ? "border-gold bg-gold/15 text-gold-bright" : "border-line text-text-muted hover:border-line-strong")}>
                  {ALL_LANGUAGES[l]}
                </button>
              ))}
            </div>
          </div>
        )}
        {cls.key === "wizard" && (
          <p className="mt-4 text-xs text-text-faint">Büyücü olarak bu seviyede büyü kitabına 2 yeni büyü yazabilirsin. Seviye atladıktan sonra Büyüler sekmesinden ekle.</p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Vazgeç</Button>
          <Button disabled={!ready} onClick={() => onSubmit({ subclassKey: needsSub ? sub : undefined, asi: needsAsi ? asi : undefined, expertise: choices.expertise ? expertise : undefined, languages: choices.languages ? langs : undefined })}><TrendingUp size={16} />Seviye Atla</Button>
        </div>
      </div>
    </div>
  );
}
