import { Gem } from "lucide-react";
import { Badge, EmptyState, Input, PageHeader, Select } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { DAMAGE_TYPES } from "@/content/srd/core";
import { ITEM_CATEGORY_LABELS, MASTERY_PROPERTIES, RARITY_LABELS, WEAPON_PROPERTIES } from "@/content/srd/equipment";

import { FavoriteStar } from "@/components/codex/FavoriteStar";
import { favoriteRefs } from "@/server/codex/service";

export const metadata = { title: "Eşya Kataloğu" };

/** Katalog grupları (spec: silah, zırh, kalkan, ekipman, büyülü eşya, iksir, biblo, diğer) */
const GROUPS: Record<string, { label: string; cats: string[] }> = {
  weapon: { label: "Silahlar", cats: ["weapon", "ammunition"] },
  armor: { label: "Zırhlar", cats: ["armor"] },
  shield: { label: "Kalkanlar", cats: ["shield"] },
  gear: { label: "Ekipman", cats: ["gear", "tool", "pack", "focus"] },
  magic: { label: "Büyülü eşyalar", cats: ["magic"] },
  potion: { label: "İksirler", cats: ["potion"] },
  trinket: { label: "Biblolar", cats: ["trinket"] },
};
const KNOWN_CATS = new Set(Object.values(GROUPS).flatMap((g) => g.cats));

function price(cp: number) {
  if (!cp) return "—";
  if (cp % 100 === 0) return `${cp / 100} GP`;
  if (cp % 10 === 0) return `${cp / 10} SP`;
  return `${cp} CP`;
}

export default async function ItemsPage({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string; rarity?: string; fav?: string }> }) {
  const user = await requireUser();
  const { q = "", cat = "", rarity = "", fav = "" } = await searchParams;
  const favSet = new Set(await favoriteRefs(user.id, "item"));
  const items = await db.item.findMany({
    where: {
      OR: [{ ownerId: null }, { ownerId: user.id }],
      ...(cat === "other" ? { category: { notIn: [...KNOWN_CATS] } } : cat && GROUPS[cat] ? { category: { in: GROUPS[cat].cats } } : {}),
      ...(rarity ? { rarity } : {}),
    },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
  const needle = q.toLocaleLowerCase("tr");
  const list = items.filter((i) => (!needle || i.name.toLocaleLowerCase("tr").includes(needle) || i.nameEn?.toLowerCase().includes(needle)) && (!fav || favSet.has(i.key ?? "")));

  return (
    <>
      <PageHeader eyebrow="Item Compendium" title="Eşya Kataloğu" subtitle="Silahlar, zırhlar, ekipmanlar, iksirler ve büyülü eşyalar (SRD 5.2)." />
      <form className="mb-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_200px_180px_auto_auto]">
        <Input name="q" defaultValue={q} placeholder="Eşya ara…" />
        <Select name="cat" defaultValue={cat}>
          <option value="">Tüm kategoriler</option>
          {Object.entries(GROUPS).map(([k, g]) => <option key={k} value={k}>{g.label}</option>)}
          <option value="other">Diğer</option>
        </Select>
        <Select name="rarity" defaultValue={rarity}>
          <option value="">Tüm nadirlikler</option>
          {Object.entries(RARITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <label className="flex items-center gap-1.5 text-sm text-text-muted"><input type="checkbox" name="fav" value="1" defaultChecked={!!fav} /> Favoriler</label>
        <button className="rounded-lg border border-line-strong bg-surface-2 px-4 text-sm hover:border-gold-dim">Filtrele</button>
      </form>
      {list.length === 0 ? <EmptyState icon={<Gem size={36} />} title="Eşleşen eşya yok" /> : (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-line text-left text-[11px] uppercase tracking-wider text-text-faint">
              <tr><th className="px-4 py-3">Eşya</th><th className="px-4 py-3">Kategori</th><th className="px-4 py-3">Özellikler</th><th className="px-4 py-3 text-right">Fiyat</th><th className="px-4 py-3 text-right">Ağırlık</th></tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {list.map((i) => {
                const props = Array.isArray(i.properties) ? (i.properties as string[]) : [];
                return (
                  <tr key={i.id} className="align-top hover:bg-surface-2/50">
                    <td className="px-4 py-2.5">
                      <p className="flex items-center gap-1 text-parchment">{i.name}{i.key && <FavoriteStar kind="item" refKey={i.key} initial={favSet.has(i.key)} />}</p>
                      <p lang="en" className="term-en text-[11px] text-text-faint">{i.nameEn}</p>
                    </td>
                    <td className="px-4 py-2.5 text-text-muted">
                      {ITEM_CATEGORY_LABELS[i.category] ?? i.category}
                      {i.rarity !== "common" && <Badge tone="arcane" className="ml-2">{RARITY_LABELS[i.rarity] ?? i.rarity}</Badge>}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-text-muted">
                      {i.damageDice && <span className="text-parchment">{i.damageDice} {DAMAGE_TYPES[i.damageType as keyof typeof DAMAGE_TYPES]}{i.versatileDice ? ` (${i.versatileDice})` : ""}. </span>}
                      {props.length > 0 && <span>{props.map((p) => WEAPON_PROPERTIES[p as keyof typeof WEAPON_PROPERTIES] ?? p).join(", ")}{i.rangeNormal ? ` ${i.rangeNormal}/${i.rangeLong}` : ""}. </span>}
                      {i.mastery && <span className="text-gold-dim">Ustalık: {MASTERY_PROPERTIES[i.mastery]?.name}. </span>}
                      {i.baseAc != null && <span className="text-parchment">ZS {i.armorCategory === "shield" ? `+${i.baseAc}` : `${i.baseAc}${i.armorCategory === "light" ? " + Çev" : i.armorCategory === "medium" ? " + Çev (en fazla 2)" : ""}`}. </span>}
                      {i.strengthReq && <span>Güç {i.strengthReq}. </span>}
                      {i.stealthDisadvantage && <span>Gizlilik dezavantajı. </span>}
                      {i.requiresAttunement && <span className="text-arcane">Bağlanma gerektirir. </span>}
                      {i.description && <span>{i.description}</span>}
                    </td>
                    <td className="px-4 py-2.5 text-right text-text-muted">{price(i.costCp)}</td>
                    <td className="px-4 py-2.5 text-right text-text-muted">{i.weightLb ? `${i.weightLb} lb` : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
