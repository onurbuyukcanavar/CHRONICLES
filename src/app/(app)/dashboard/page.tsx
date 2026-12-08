import Link from "next/link";
import { Castle, Dices, Plus, Sparkles, Swords, Users } from "lucide-react";
import { Badge, ButtonLink, Meter, Panel, PanelTitle } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { CLASSES } from "@/content/srd/classes";
import { SPECIES } from "@/content/srd/species";
import { aiStatus } from "@/ai/registry";

export const metadata = { title: "Karargâh" };

const PHASES = [
  { n: 0, name: "Temel Altyapı", done: true },
  { n: 1, name: "Karakter & Kural Motoru", done: true },
  { n: 2, name: "Solo Macera (AI DM) & Günlük", done: true },
  { n: 3, name: "Dünya & Atmosfer", done: false },
  { n: 4, name: "DM Stüdyosu", done: false },
  { n: 5, name: "Atölye & Ansiklopedi", done: false },
];

export default async function Dashboard() {
  const user = await requireUser();
  const [characters, rolls, rollCount, ai] = await Promise.all([
    db.character.findMany({ where: { ownerId: user.id }, include: { classes: true }, orderBy: { updatedAt: "desc" }, take: 4 }),
    db.diceRoll.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 6 }),
    db.diceRoll.count({ where: { userId: user.id } }),
    aiStatus(user.id),
  ]);
  const hour = new Date().getHours();
  const greet = hour < 6 ? "Gece yarısı nöbetinde" : hour < 12 ? "Günaydın" : hour < 18 ? "İyi günler" : "İyi akşamlar";

  return (
    <>
      <header className="mb-8 animate-rise">
        <p className="font-display mb-1 text-xs uppercase tracking-[0.25em] text-gold-dim">Karargâh</p>
        <h1 className="font-display text-gilded text-3xl font-semibold sm:text-4xl">{greet}, {user.displayName}.</h1>
        <p className="font-prose mt-2 text-xl text-parchment-dim">Ocağın ateşi yanıyor. Bugün hangi kroniği yazacaksın?</p>
      </header>

      <section className="mb-8 grid gap-4 sm:grid-cols-3">
        <QuickCard href="/characters/new" icon={<Plus size={22} />} title="Yeni Karakter" text="Tür, sınıf ve geçmiş seç; kurallar motoru gerisini hesaplar." />
        <QuickCard href="/adventure" icon={<Swords size={22} />} title="Solo Macera" text="Hazır maceraları AI olmadan oyna ya da AI DM ile serbest maceraya çık." />
        <QuickCard href="/studio" icon={<Castle size={22} />} title="DM Stüdyosu" text="Kendi dünyanı ve senaryonu hazırla." badge="Phase 4" />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Panel ornate className="p-5">
          <PanelTitle icon={<Users size={14} />} action={<Link href="/characters" className="text-xs text-gold hover:text-gold-bright">Tümü →</Link>}>Kahramanların</PanelTitle>
          {characters.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-text-muted">Henüz bir karakterin yok.</p>
              <ButtonLink href="/characters/new" className="mt-4">İlk Karakterini Yarat</ButtonLink>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {characters.map((c) => (
                <li key={c.id}>
                  <Link href={`/characters/${c.id}`} className="block rounded-lg border border-line bg-night/40 p-4 transition-colors hover:border-gold-dim">
                    <p className="font-display text-parchment">{c.name}</p>
                    <p className="text-xs text-text-muted">{SPECIES[c.speciesKey]?.name} {CLASSES[c.classes[0]?.classKey ?? ""]?.name} · Sv. {c.level}</p>
                    <Meter value={c.currentHp} max={c.maxHp} className="mt-3" />
                    <p className="mt-1 text-right text-[11px] text-text-faint">{c.currentHp}/{c.maxHp} CP</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel className="p-5">
            <PanelTitle icon={<Sparkles size={14} />}>Yapay Zekâ Dungeon Master</PanelTitle>
            {ai.configured && ai.supported ? (
              <p className="text-sm text-text-muted"><Badge tone="emerald">Hazır</Badge> <span className="ml-1">{ai.providerLabel} · {ai.model}</span></p>
            ) : ai.configured ? (
              <p className="text-sm text-text-muted"><Badge tone="ember">Desteklenmiyor</Badge> <span className="mt-2 block">{ai.providerLabel} bağdaştırıcısı henüz yazılmadı. Serbest Macera için <Link href="/settings" className="text-gold hover:text-gold-bright">Ayarlar</Link>&apos;dan Claude ya da yerel model (Ollama) seç.</span></p>
            ) : (
              <p className="text-sm text-text-muted"><Badge>Kapalı</Badge> <span className="mt-2 block">Hazır Maceralar, karakterler ve zarlar AI olmadan çalışır. Serbest Macera için <Link href="/settings" className="text-gold hover:text-gold-bright">Ayarlar</Link>&apos;dan Claude ya da ücretsiz yerel model (Ollama) seç.</span></p>
            )}
          </Panel>
          <Panel className="p-5">
            <PanelTitle icon={<Dices size={14} />} action={<Link href="/dice" className="text-xs text-gold hover:text-gold-bright">Zar Masası →</Link>}>Son Atışlar</PanelTitle>
            {rolls.length === 0 ? <p className="text-sm text-text-faint">Henüz zar atılmadı.</p> : (
              <ul className="space-y-1.5 text-sm">
                {rolls.map((r) => (
                  <li key={r.id} className="flex justify-between gap-2"><span className="truncate text-text-muted">{r.reason ?? r.notation}</span><span className="font-display text-parchment">{r.total}</span></li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-[11px] text-text-faint">Toplam {rollCount} atış kayıtlı.</p>
          </Panel>
          <Panel className="p-5">
            <PanelTitle>Geliştirme Yol Haritası</PanelTitle>
            <ul className="space-y-1.5 text-sm">
              {PHASES.map((p) => (
                <li key={p.n} className="flex items-center gap-2">
                  <span className={p.done ? "text-emerald" : "text-text-faint"}>{p.done ? "✓" : "○"}</span>
                  <span className={p.done ? "text-parchment" : "text-text-muted"}>Phase {p.n} — {p.name}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}

function QuickCard({ href, icon, title, text, badge }: { href: string; icon: React.ReactNode; title: string; text: string; badge?: string }) {
  return (
    <Link href={href} className="panel panel-ornate group block p-5 transition-colors hover:border-gold-dim animate-rise">
      <div className="flex items-start justify-between">
        <span className="text-gold group-hover:text-gold-bright">{icon}</span>
        {badge && <Badge>{badge}</Badge>}
      </div>
      <p className="font-display mt-3 text-lg text-parchment">{title}</p>
      <p className="mt-1 text-sm text-text-muted">{text}</p>
    </Link>
  );
}
