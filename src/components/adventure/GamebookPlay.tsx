"use client";
// Hazır macera (oyun kitabı) ekranı — AI gerektirmez. Seçimler ve savaş eylemleri sunucuya gider,
// zarları ve sonuçları oyun motoru belirler; yanıt güncel görünümdür.
import { useEffect, useRef, useState } from "react";
import { BookOpen, Crosshair, Dices, Footprints, FlaskConical, History, IdCard, ScrollText, Sparkles, Swords } from "lucide-react";
import { SCENE_SKETCHES, type SceneSketchKey } from "@/content/sketches";
import { SketchSvg } from "@/components/sketch/SketchFrame";
import { SCENE_H, SCENE_W, SceneDrawing } from "@/components/sketch/scenes";
import { Badge, Button, ButtonLink, Field, Panel, Select, cx } from "@/components/ui";
import type { GamebookView } from "@/server/gamebook/service";
import type { Volumes } from "@/audio/ambience";
import { AdventureSidebar, Entry } from "./AdventureParts";
import { CheckpointPanel, RESTORE_CONFIRM, type Checkpoint } from "./CheckpointPanel";

type Action =
  | { type: "choice"; choiceId: string }
  | { type: "attack"; targetId: string; weapon?: string; spellKey?: string; slotLevel?: number }
  | { type: "cast"; spellKey: string; slotLevel?: number; targetIds?: string[] }
  | { type: "potion" }
  | { type: "flee" };

const ENDING_TONE = { victory: "border-emerald/50", defeat: "border-bordo-bright/50", neutral: "border-line" } as const;
const ENDING_LABEL = { victory: "Zafer", defeat: "Yenilgi", neutral: "Belirsiz son" } as const;
const ENDING_LINE = {
  victory: "Hikâye burada iyi bir yerde kapanıyor. Kazandığın XP, altın ve eşyalar karakterinde kalır.",
  defeat: "Bu kez şans senden yana değildi. Son kayıt noktasından devam edebilir ya da yeni bir maceraya çıkabilirsin.",
  neutral: "Hikâye yarım kaldı. Belki bir gün geri dönersin. Kazandıkların karakterinde kalır.",
} as const;

/** Maceranın sonunda büyük eskizli kapanış sayfası. */
function EndingScreen({ ending, sketch, character, resume, busy, onResume }: {
  ending: NonNullable<GamebookView["gamebook"]["ending"]>; sketch: SceneSketchKey | null; character: GamebookView["character"];
  /** Dönülebilecek en yeni kayıt (zaferde yok) */
  resume: Checkpoint | null; busy: boolean; onResume: (cp: Checkpoint) => void;
}) {
  const k = ending.kind;
  return (
    <Panel ornate className={cx("overflow-hidden p-0 text-center page-turn", ENDING_TONE[k])}>
      {sketch && (
        <div className="sketch-draw border-b border-line">
          <SketchSvg width={SCENE_W} height={SCENE_H} label={SCENE_SKETCHES[sketch]} className={cx("block h-auto w-full", k === "defeat" && "grayscale-[0.5]")}>
            <SceneDrawing name={sketch} />
          </SketchSvg>
        </div>
      )}
      <div className="p-6">
        <p className={cx("font-display text-xs uppercase tracking-[0.3em]", k === "victory" ? "text-gold" : k === "defeat" ? "text-bordo-bright" : "text-text-faint")}>{ENDING_LABEL[k]}</p>
        <p className="font-display text-gilded mt-1 text-3xl font-semibold">{ending.title}</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-text-muted">{ENDING_LINE[k]}</p>
        {character && (
          <p className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-text-faint">
            <span>{character.name}</span><span>Seviye {character.level}</span><span>{character.xp} XP</span><span>{character.gp} altın</span>
          </p>
        )}
        {resume && (
          <div className="mx-auto mt-5 max-w-md rounded-lg border border-gold-dim/50 bg-gold/5 p-3">
            <Button disabled={busy} onClick={() => onResume(resume)} className="w-full"><History size={15} /> Son kayıttan devam et</Button>
            <p className="mt-1.5 text-xs text-text-faint">{resume.label}</p>
          </div>
        )}
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {character && <ButtonLink href={`/journal?character=${character.id}`} variant="secondary"><ScrollText size={14} /> Günlüğü oku</ButtonLink>}
          {character && <ButtonLink href={`/characters/${character.id}/kart`} variant="secondary"><IdCard size={14} /> Karakter kartı</ButtonLink>}
          <ButtonLink href="/adventure"><BookOpen size={14} /> Yeni maceraya başla</ButtonLink>
        </div>
      </div>
    </Panel>
  );
}

export function GamebookPlay({ initial, volumes }: { initial: GamebookView; volumes: Volumes }) {
  const [view, setView] = useState(initial);
  // Sayfa açıldığında var olan kayıtlar "eski" sayılır; yeni gelenler sayfa çevirme ve eskiz çizme efektiyle belirir.
  // Yeni başlamış bir macerada ilk sahne de efektle açılır.
  const [seenIds] = useState(() => new Set(initial.transcript.length <= 3 ? [] : initial.transcript.map((t) => t.id)));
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

  const act = (action: Action) => post("act", action);
  const save = () => post("checkpoints", { type: "save" });
  function restore(cp: Checkpoint) {
    if (window.confirm(RESTORE_CONFIRM)) post("checkpoints", { type: "restore", checkpointId: cp.id });
  }

  async function post(path: "act" | "checkpoints", body: object) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/adventures/${view.id}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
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
  const resume = gb.ending && gb.ending.kind !== "victory" ? gb.checkpoints.find((x) => !x.blocked) ?? null : null;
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
            {view.transcript.map((t) => <Entry key={t.id} entry={t} fresh={!seenIds.has(t.id)} />)}
          </ol>
          {error && <p role="alert" className="mt-4 rounded-md border border-bordo-bright/50 bg-bordo/30 p-3 text-sm text-parchment">{error}</p>}
          <div ref={bottomRef} />
        </Panel>

        <div className="mt-4">
          {gb.ending ? (
            <EndingScreen ending={gb.ending} sketch={gb.endingSketch} character={c} resume={resume} busy={busy} onResume={restore} />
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
          {(!gb.ending || gb.ending.kind !== "victory") && (
            <div className="mt-4">
              <CheckpointPanel checkpoints={gb.checkpoints} saveBlocked={gb.saveBlocked} busy={busy} onSave={save} onRestore={restore} />
            </div>
          )}
        </div>
      </section>

      <AdventureSidebar view={view} volumes={volumes} />
    </div>
  );
}
