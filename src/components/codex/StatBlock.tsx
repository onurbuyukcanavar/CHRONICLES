// Canavar istatistik bloğu (parşömen). Tam tanım (DM / Keşfedilmiş) ya da oyuncunun kısmi bilgisi.
import { ABILITIES, ABILITY_INFO, CONDITIONS, DAMAGE_TYPES, SIZES, SKILLS } from "@/content/srd/core";
import type { MonsterDef } from "@/content/srd/monsters";
import { formatModifier } from "@/engine/dice";
import { formatCr } from "@/engine/encounter";
import { abilityModifier } from "@/engine/rules";

const dmg = (xs?: string[]) => (xs ?? []).map((d) => DAMAGE_TYPES[d as keyof typeof DAMAGE_TYPES] ?? d).join(", ");
const size = (s: string) => SIZES[s as keyof typeof SIZES] ?? s;
const SPEED_TR: Record<string, string> = { walk: "", fly: "uçma ", swim: "yüzme ", climb: "tırmanma ", burrow: "kazma " };
export const speedText = (sp: Record<string, number>) => Object.entries(sp).map(([k, v]) => `${SPEED_TR[k] ?? k + " "}${v} ft`).join(", ");

function Block({ title, items }: { title: string; items?: { name: string; description: string }[] }) {
  if (!items?.length) return null;
  return (
    <>
      <p className="font-display mt-3 border-b border-[#7a1e2c]/50 text-sm text-[#5c1520]">{title}</p>
      {items.map((a) => <p key={a.name} className="mt-1.5 text-sm"><b><i>{a.name}.</i></b> {a.description}</p>)}
    </>
  );
}

export function StatHeader({ name, type, sizeKey, alignment }: { name: string; type: string; sizeKey: string; alignment?: string }) {
  return (
    <div>
      <h2 className="font-display text-2xl font-semibold text-[#5c1520]">{name}</h2>
      <p className="font-prose italic text-[#5a4026]">{size(sizeKey)} {type}{alignment ? `, ${alignment}` : ""}</p>
    </div>
  );
}

export function StatBlock({ m }: { m: MonsterDef }) {
  const saves = Object.entries(m.savingThrows ?? {});
  const skills = Object.entries(m.skills ?? {});
  return (
    <div className="text-[#2b1d10]">
      <div className="my-3 h-0.5 bg-gradient-to-r from-[#7a1e2c] to-transparent" />
      <p className="text-sm"><b>Zırh Sınıfı</b> {m.ac} · <b>Can Puanı</b> {m.hp} ({m.hitDice}) · <b>Hız</b> {speedText(m.speed)}</p>
      <div className="my-3 grid grid-cols-6 gap-1 text-center">
        {ABILITIES.map((a) => (
          <div key={a}><p className="text-[10px] font-bold tracking-wider text-[#7a1e2c]">{ABILITY_INFO[a].short}</p><p className="text-sm">{m[a]} ({formatModifier(abilityModifier(m[a]))})</p></div>
        ))}
      </div>
      <div className="space-y-0.5 text-sm">
        {saves.length > 0 && <p><b>Kurtarma Zarları</b> {saves.map(([k, v]) => `${ABILITY_INFO[k as keyof typeof ABILITY_INFO]?.short ?? k} ${formatModifier(v as number)}`).join(", ")}</p>}
        {skills.length > 0 && <p><b>Beceriler</b> {skills.map(([k, v]) => `${(SKILLS as Record<string, { tr?: string }>)[k]?.tr ?? k} ${formatModifier(v)}`).join(", ")}</p>}
        {m.vulnerabilities?.length ? <p><b>Zayıflıklar</b> {dmg(m.vulnerabilities)}</p> : null}
        {m.resistances?.length ? <p><b>Dirençler</b> {dmg(m.resistances)}</p> : null}
        {m.immunities?.length ? <p><b>Hasar Bağışıklıkları</b> {dmg(m.immunities)}</p> : null}
        {m.conditionImmunities?.length ? <p><b>Durum Bağışıklıkları</b> {m.conditionImmunities.map((c) => (CONDITIONS as Record<string, { tr: string }>)[c]?.tr ?? c).join(", ")}</p> : null}
        <p><b>Duyular</b> {m.senses || "—"}</p>
        <p><b>Diller</b> {m.languages || "—"}</p>
        <p><b>Meydan Okuma</b> {formatCr(m.cr)} ({m.xp} XP)</p>
      </div>
      <Block title="Özellikler" items={m.traits} />
      <Block title="Eylemler" items={m.actions} />
      <Block title="Bonus Eylemler" items={m.bonusActions} />
      <Block title="Tepkiler" items={m.reactions} />
      <Block title="Efsanevi Eylemler" items={m.legendaryActions} />
      {m.description && <p className="mt-3 text-sm italic text-[#5a4026]">{m.description}</p>}
      {(m.habitat || m.behavior) && (
        <dl className="mt-2 space-y-0.5 text-sm">
          {m.habitat && <div><dt className="inline font-semibold">Yaşam alanı: </dt><dd className="inline">{m.habitat}</dd></div>}
          {m.behavior && <div><dt className="inline font-semibold">Davranış: </dt><dd className="inline">{m.behavior}</dd></div>}
        </dl>
      )}
      {m.lore && <p className="mt-2 whitespace-pre-wrap text-sm"><b>Hikâye: </b>{m.lore}</p>}
    </div>
  );
}
