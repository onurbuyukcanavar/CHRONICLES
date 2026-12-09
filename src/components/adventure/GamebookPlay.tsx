"use client";
// Hazır macera (oyun kitabı) ekranı — AI gerektirmez. Seçimler ve savaş eylemleri sunucuya gider,
// zarları ve sonuçları oyun motoru belirler; yanıt güncel görünümdür.
import { useEffect, useRef, useState } from "react";
import { BookOpen, Crosshair, Dices, Footprints, FlaskConical, ScrollText, Sparkles, Swords, Trophy } from "lucide-react";
import { Badge, Button, ButtonLink, Field, Panel, Select, cx } from "@/components/ui";
import type { GamebookView } from "@/server/gamebook/service";
import type { Volumes } from "@/audio/ambience";
import { AdventureSidebar, Entry } from "./AdventureParts";

type Action =
  | { type: "choice"; choiceId: string }
  | { type: "attack"; targetId: string; weapon?: string; spellKey?: string; slotLevel?: number }
  | { type: "cast"; spellKey: string; slotLevel?: number; targetIds?: string[] }
  | { type: "potion" }
  | { type: "flee" };

const ENDING_TONE = { victory: "border-emerald/50", defeat: "border-bordo-bright/50", neutral: "border-line" } as const;

export function GamebookPlay({ initial, volumes }: { initial: GamebookView; volumes: Volumes }) {
  const [view, setView] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<string>("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const gb = view.gamebook;
  const ca = gb.combatActions;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [view.transcript.length]);

  const busyRef = useRef(false);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);
  // Kampanya oturumunda DM canlı müdahale edebilir: boştayken görünümü periyodik yenile
  useEffect(() => {
    if (!view.live || view.status !== "active") return;
    const t = setInterval(async () => {
      if (document.hidden || busyRef.current) return;
      const res = await fetch(`/api/adventures/${view.id}`).catch(() => null);
      if (res?.ok && !busyRef.current) setView((await res.json()) as GamebookView);
    }, 6000);
    return () => clearInterval(t);
  }, [view.id, view.live, view.status]);

  const targetId = ca?.targets.some((t) => t.id === target) ? target : ca?.targets[0]?.id ?? "";

  async function act(action: Action) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/adventures/${view.id}/act`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Eylem başarısız oldu");
      setView(data as GamebookView);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const c = view.character;
  const canDrink = gb.potions > 0 && !!c && c.currentHp < c.maxHp && !gb.ending && (!ca || ca.yourTurn);

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <section aria-label="Anlatım" className="min-w-0">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display text-xs uppercase tracking-[0.25em] text-gold-dim">Hazır Macera · {gb.module.title}</p>
            <h1 className="font-display text-gilded break-words text-2xl font-semibold sm:text-3xl">{view.title}</h1>
          </div>
          <ButtonLink href="/adventure" variant="ghost">← Maceralar</ButtonLink>
        </header>

        <Panel ornate className="p-4 sm:p-6">
          <ol className="space-y-5" aria-live="polite">
            {view.transcript.map((t) => <Entry key={t.id} entry={t} />)}
          </ol>
          {error && <p role="alert" className="mt-4 rounded-md border border-bordo-bright/50 bg-bordo/30 p-3 text-sm text-parchment">{error}</p>}
          <div ref={bottomRef} />
        </Panel>

        <div className="mt-4">
          {gb.ending ? (
            <Panel className={cx("p-5 text-center animate-rise", ENDING_TONE[gb.ending.kind])}>
              <Trophy className={cx("mx-auto", gb.ending.kind === "victory" ? "text-gold" : "text-text-faint")} />
              <p className="font-display mt-2 text-xl text-parchment">{gb.ending.title}</p>
              <p className="mt-1 text-sm text-text-muted">Macera sona erdi. Kazandığın XP, altın ve eşyalar karakterinde kalır.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {c && <ButtonLink href={`/journal?character=${c.id}`} variant="secondary"><ScrollText size={14} /> Günlüğü oku</ButtonLink>}
                <ButtonLink href="/adventure"><BookOpen size={14} /> Yeni maceraya başla</ButtonLink>
              </div>
            </Panel>
          ) : ca ? (
            <Panel className="border-bordo-bright/40 p-4">
              <p className="font-display mb-3 flex items-center gap-2 text-sm uppercase tracking-widest text-bordo-bright"><Swords size={14} /> Savaş — {ca.yourTurn ? "senin sıran" : "düşmanın sırası"}</p>
              {ca.yourTurn ? (
                <div className="space-y-4">
                  {ca.targets.length > 1 && (
                    <Field label="Hedef">
                      <Select value={targetId} onChange={(e) => setTarget(e.target.value)}>
                        {ca.targets.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </Select>
                    </Field>
                  )}
                  {ca.targets.length === 1 && <p className="text-sm text-text-muted">Hedef: <span className="text-parchment">{ca.targets[0].name}</span></p>}
                  <div className="grid gap-2 sm:grid-cols-2">
                    {ca.weapons.map((w) => (
                      <Button key={w.name} variant="secondary" disabled={busy || !targetId} onClick={() => act({ type: "attack", targetId, weapon: w.name })} className="justify-start text-left">
                        <Crosshair size={15} className="shrink-0" />
                        <span className="min-w-0"><span className="block truncate">{w.name}</span><span className="block text-[11px] text-text-faint">+{w.attackBonus} · {w.damage}</span></span>
                      </Button>
                    ))}
                    {ca.spells.map((s) => (
                      <Button
                        key={s.key}
                        variant="secondary"
                        disabled={busy || (s.mode !== "heal" && !targetId)}
                        className="justify-start text-left"
                        onClick={() =>
                          s.mode === "attack"
                            ? act({ type: "attack", targetId, spellKey: s.key, slotLevel: s.slotLevels[0] })
                            : act({ type: "cast", spellKey: s.key, slotLevel: s.slotLevels[0], targetIds: s.mode === "save" ? [targetId] : undefined })
                        }
                      >
                        <Sparkles size={15} className="shrink-0 text-arcane" />
                        <span className="min-w-0"><span className="block truncate">{s.name}</span><span className="block text-[11px] text-text-faint">{s.level === 0 ? "Cantrip" : `${s.slotLevels[0]}. sv yuva`} · {s.mode === "attack" ? "büyü saldırısı" : s.mode === "save" ? "kurtarma" : "iyileştirme"}</span></span>
                      </Button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canDrink && <Button variant="ghost" disabled={busy} onClick={() => act({ type: "potion" })}><FlaskConical size={14} /> İksir iç ({gb.potions})</Button>}
                    {ca.canFlee && <Button variant="ghost" disabled={busy} onClick={() => act({ type: "flee" })}><Footprints size={14} /> Kaç</Button>}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-text-muted">Düşmanlar hamlesini yapıyor…</p>
              )}
            </Panel>
          ) : (
            <Panel className="p-4">
              <p className="font-display mb-3 text-sm uppercase tracking-widest text-gold">Ne yaparsın?</p>
              <ul className="space-y-2">
                {gb.choices.map((ch) => (
                  <li key={ch.id}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act({ type: "choice", choiceId: ch.id })}
                      className="flex w-full items-center gap-3 rounded-lg border border-line bg-night/40 px-4 py-3 text-left text-parchment transition-colors hover:border-gold-dim hover:bg-gold/5 disabled:cursor-wait disabled:opacity-60"
                    >
                      {ch.kind === "check" ? <Dices size={16} className="shrink-0 text-gold" /> : ch.kind === "combat" ? <Swords size={16} className="shrink-0 text-bordo-bright" /> : <Footprints size={16} className="shrink-0 text-text-faint" />}
                      <span className="flex-1">{ch.label}</span>
                      {ch.hint && <Badge tone="default">{ch.hint}</Badge>}
                    </button>
                  </li>
                ))}
              </ul>
              {canDrink && (
                <Button variant="ghost" className="mt-3" disabled={busy} onClick={() => act({ type: "potion" })}><FlaskConical size={14} /> İyileştirme iksiri iç ({gb.potions})</Button>
              )}
              <p className="mt-3 text-[11px] text-text-faint">Zarlı seçimlerde kontrolü oyun motoru atar; Zorluk Sınıfı gizlidir.</p>
            </Panel>
          )}
        </div>
      </section>

      <AdventureSidebar view={view} volumes={volumes} />
    </div>
  );
}
