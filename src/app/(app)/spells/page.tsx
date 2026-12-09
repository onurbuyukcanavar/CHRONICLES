import { Sparkles } from "lucide-react";
import { Badge, EmptyState, Input, PageHeader, Select } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { SPELL_SCHOOLS } from "@/content/srd/core";
import { CLASSES } from "@/content/srd/classes";
import { FavoriteStar } from "@/components/codex/FavoriteStar";
import { favoriteRefs } from "@/server/codex/service";

export const metadata = { title: "Büyü Kitabı" };

type SP = Promise<{ q?: string; level?: string; school?: string; cls?: string; flag?: string; fav?: string; char?: string }>;

export default async function SpellsPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser();
  const { q = "", level = "", school = "", cls = "", flag = "", fav = "", char = "" } = await searchParams;
  const [favs, characters] = await Promise.all([
    favoriteRefs(user.id, "spell"),
    db.character.findMany({ where: { ownerId: user.id }, orderBy: { name: "asc" }, select: { id: true, name: true, spells: { select: { prepared: true, alwaysPrepared: true, spell: { select: { key: true } } } } } }),
  ]);
  const favSet = new Set(favs);
  const chosen = characters.find((c) => c.id === char);
  const known = new Map((chosen?.spells ?? []).map((cs) => [cs.spell.key, cs.prepared || cs.alwaysPrepared]));
  const spells = await db.spell.findMany({
    where: {
      OR: [{ ownerId: null }, { ownerId: user.id }],
      ...(level !== "" ? { level: Number(level) } : {}),
      ...(school ? { school } : {}),
      ...(flag === "concentration" ? { concentration: true } : flag === "ritual" ? { ritual: true } : {}),
    },
    orderBy: [{ level: "asc" }, { name: "asc" }],
  });
  const needle = q.toLocaleLowerCase("tr");
  const list = spells.filter((s) =>
    (!needle || s.name.toLocaleLowerCase("tr").includes(needle) || s.nameEn?.toLowerCase().includes(needle)) &&
    (!cls || (s.classes as string[]).includes(cls)) &&
    (!fav || favSet.has(s.key ?? "")) &&
    (!chosen || known.has(s.key ?? "")),
  );

  return (
    <>
      <PageHeader eyebrow="Spellbook" title="Büyü Kitabı" subtitle="SRD 5.2 büyüleri. Bir karakter seçersen yalnızca onun bildiği büyüler, hazırlananlar vurgulu gösterilir." />
      <form className="mb-6 grid items-center gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Input name="q" className="sm:col-span-2" defaultValue={q} placeholder="Büyü ara (Türkçe veya İngilizce)…" />
        <Select name="level" defaultValue={level}>
          <option value="">Tüm seviyeler</option>
          <option value="0">Cantrip</option>
          {[1, 2, 3].map((l) => <option key={l} value={l}>{l}. seviye</option>)}
        </Select>
        <Select name="school" defaultValue={school}>
          <option value="">Tüm okullar</option>
          {Object.entries(SPELL_SCHOOLS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Select name="cls" defaultValue={cls}>
          <option value="">Tüm sınıflar</option>
          {Object.values(CLASSES).filter((c) => c.casterType !== "none").map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}
        </Select>
        <Select name="flag" defaultValue={flag}>
          <option value="">Tüm büyüler</option>
          <option value="concentration">Konsantrasyon</option>
          <option value="ritual">Ritüel</option>
        </Select>
        <Select name="char" defaultValue={char}>
          <option value="">Karakter seçme</option>
          {characters.map((c) => <option key={c.id} value={c.id}>{c.name} bilir</option>)}
        </Select>
        <div className="flex items-center justify-between gap-2 sm:col-span-2 lg:col-span-1">
          <label className="flex items-center gap-1.5 text-sm text-text-muted"><input type="checkbox" name="fav" value="1" defaultChecked={!!fav} /> Favoriler</label>
          <button className="h-10 rounded-lg border border-line-strong bg-surface-2 px-4 text-sm hover:border-gold-dim">Filtrele</button>
        </div>
      </form>
      {list.length === 0 ? <EmptyState icon={<Sparkles size={36} />} title="Eşleşen büyü yok">Filtreleri değiştirmeyi dene.</EmptyState> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((s) => (
            <li key={s.id} className={chosen && known.get(s.key ?? "") ? "panel border-gold/60 p-4" : "panel p-4"}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-parchment">{s.name}</p>
                  <p className="text-xs text-text-faint"><span lang="en" className="term-en">{s.nameEn} · </span>{s.level === 0 ? "Cantrip" : `${s.level}. seviye`} · {SPELL_SCHOOLS[s.school as keyof typeof SPELL_SCHOOLS]}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {chosen && <Badge tone={known.get(s.key ?? "") ? "gold" : "default"}>{known.get(s.key ?? "") ? "Hazır" : "Biliniyor"}</Badge>}
                  {s.concentration && <Badge tone="ember">K</Badge>}
                  {s.ritual && <Badge tone="arcane">R</Badge>}
                  {s.key && <FavoriteStar kind="spell" refKey={s.key} initial={favSet.has(s.key)} />}
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                <dt className="text-text-muted">Kullanım</dt><dd>{s.castingTime}</dd>
                <dt className="text-text-muted">Menzil</dt><dd>{s.range}</dd>
                <dt className="text-text-muted">Bileşenler</dt><dd>{s.components}{s.material ? ` (${s.material})` : ""}</dd>
                <dt className="text-text-muted">Süre</dt><dd>{s.concentration ? "Konsantrasyon, " : ""}{s.duration}</dd>
              </dl>
              <p className="mt-3 text-sm text-text-muted">{s.description}</p>
              {s.higherLevels && <p className="mt-1 text-xs text-text-faint"><span className="text-gold-dim">Daha yüksek seviyelerde:</span> {s.higherLevels}</p>}
              <p className="mt-2 text-[11px] text-text-faint">{(s.classes as string[]).map((k) => CLASSES[k]?.name ?? k).join(", ")}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
