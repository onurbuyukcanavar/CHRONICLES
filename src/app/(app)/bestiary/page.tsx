import { Skull } from "lucide-react";
import { Badge, Input, PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { ABILITIES, ABILITY_INFO, DAMAGE_TYPES, SIZES } from "@/content/srd/core";
import { abilityModifier } from "@/engine/rules";
import { formatModifier } from "@/engine/dice";

export const metadata = { title: "Bestiary" };

function cr(n: number) {
  return n === 0.125 ? "1/8" : n === 0.25 ? "1/4" : n === 0.5 ? "1/2" : String(n);
}

type Action = { name: string; description: string };

export default async function BestiaryPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const { q = "" } = await searchParams;
  const monsters = await db.monster.findMany({ where: { OR: [{ ownerId: null }, { ownerId: user.id }] }, orderBy: [{ cr: "asc" }, { name: "asc" }] });
  const needle = q.toLocaleLowerCase("tr");
  const list = monsters.filter((m) => !needle || m.name.toLocaleLowerCase("tr").includes(needle) || m.nameEn?.toLowerCase().includes(needle));

  return (
    <>
      <PageHeader eyebrow="Bestiary" title="Bestiary" subtitle="Başlangıç SRD canavarları. Keşif temelli bilgi düzeyleri (Bilinmiyor → Keşfedilmiş), DM'in kendi yaratıkları ve karşılaşma oluşturucu Phase 5'te eklenecek." />
      <form className="mb-6 max-w-md"><Input name="q" defaultValue={q} placeholder="Canavar ara…" /></form>
      <ul className="grid gap-5 lg:grid-cols-2">
        {list.map((m) => (
          <li key={m.id} className="parchment p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#5c1520]">{m.name}</h2>
                <p className="font-prose italic text-[#5a4026]">{SIZES[m.size as keyof typeof SIZES] ?? m.size} {m.type}, {m.alignment}</p>
              </div>
              <Skull className="text-[#7a5a2e]" size={22} />
            </div>
            <div className="my-3 h-0.5 bg-gradient-to-r from-[#7a1e2c] to-transparent" />
            <p className="text-sm"><b>Zırh Sınıfı</b> {m.ac} · <b>Can Puanı</b> {m.hp} ({m.hitDice}) · <b>Hız</b> {Object.entries(m.speed as Record<string, number>).map(([k, v]) => `${k === "walk" ? "" : k + " "}${v} ft`).join(", ")}</p>
            <div className="my-3 grid grid-cols-6 gap-1 text-center">
              {ABILITIES.map((a) => (
                <div key={a}><p className="text-[10px] font-bold tracking-wider text-[#7a1e2c]">{ABILITY_INFO[a].short}</p><p className="text-sm">{m[a]} ({formatModifier(abilityModifier(m[a]))})</p></div>
              ))}
            </div>
            <div className="space-y-0.5 text-sm">
              {m.vulnerabilities && <p><b>Zayıflıklar</b> {(m.vulnerabilities as string[]).map((d) => DAMAGE_TYPES[d as keyof typeof DAMAGE_TYPES] ?? d).join(", ")}</p>}
              {m.immunities && <p><b>Bağışıklıklar</b> {(m.immunities as string[]).map((d) => DAMAGE_TYPES[d as keyof typeof DAMAGE_TYPES] ?? d).join(", ")}</p>}
              <p><b>Duyular</b> {m.senses}</p>
              <p><b>Diller</b> {m.languages}</p>
              <p><b>Meydan Okuma</b> {cr(m.cr)} ({m.xp} XP)</p>
            </div>
            {(m.traits as Action[] | null)?.map((t) => <p key={t.name} className="mt-2 text-sm"><b><i>{t.name}.</i></b> {t.description}</p>)}
            <p className="font-display mt-3 border-b border-[#7a1e2c]/50 text-sm text-[#5c1520]">Eylemler</p>
            {(m.actions as Action[]).map((a) => <p key={a.name} className="mt-1.5 text-sm"><b><i>{a.name}.</i></b> {a.description}</p>)}
            {(m.bonusActions as Action[] | null)?.length ? (
              <>
                <p className="font-display mt-3 border-b border-[#7a1e2c]/50 text-sm text-[#5c1520]">Bonus Eylemler</p>
                {(m.bonusActions as Action[]).map((a) => <p key={a.name} className="mt-1.5 text-sm"><b><i>{a.name}.</i></b> {a.description}</p>)}
              </>
            ) : null}
            <p className="mt-3 text-sm italic text-[#5a4026]">{m.description}</p>
            <div className="mt-2 flex flex-wrap gap-1"><Badge className="border-[#b89c68] text-[#5a4026]">{m.habitat}</Badge></div>
          </li>
        ))}
      </ul>
    </>
  );
}
