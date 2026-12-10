"use client";
// AI DM ve Hazır Macera ekranlarının ortak parçaları: anlatım kayıtları, olay kartları ve yan panel.
import { SceneSketch } from "@/components/sketch/SceneSketch";
import { CharacterSketch } from "@/components/sketch/CharacterSketch";
import Link from "next/link";
import { useMemo } from "react";
import { CheckCircle2, Circle, Dices, Flame, Heart, ScrollText, Shield, Skull, Sparkles, Swords, Users } from "lucide-react";
import type { Volumes } from "@/audio/ambience";
import { SceneAtmosphere } from "@/components/atmosphere/SceneAtmosphere";
import { AdventureMap } from "@/components/world/AdventureMap";
import { Badge, Meter, Panel, PanelTitle, cx } from "@/components/ui";
import type { AdventureView, TranscriptEntry } from "@/server/dm/state";
import type { PublicEvent } from "@/ai/loop";
import { Narration } from "./Narration";


/** fresh: bu oturumda yeni gelen kayıt (sayfa çevirme ve eskiz çizme efekti yalnızca onlara uygulanır). */
export function Entry({ entry, fresh = false }: { entry: TranscriptEntry; fresh?: boolean }) {
  if (entry.type === "player") {
    return (
      <li className="ml-auto max-w-[85%] rounded-lg border border-line bg-surface-2/70 px-4 py-2.5 text-sm text-parchment">
        <span className="sr-only">Sen: </span>
        {entry.text}
      </li>
    );
  }
  if (entry.type === "event" && entry.event) return <li><EventCard event={entry.event} /></li>;
  if (entry.illustration) {
    return (
      <li className={cx("flow-root", fresh && "page-turn")}>
        <SceneSketch name={entry.illustration} draw={fresh} className="mb-3 sm:float-right sm:mb-2 sm:ml-5 sm:w-64" />
        <Narration text={entry.text ?? ""} />
      </li>
    );
  }
  return <li className={fresh ? "page-turn" : undefined}><Narration text={entry.text ?? ""} /></li>;
}

export function EventCard({ event }: { event: PublicEvent }) {
  const tone = event.tone === "good" ? "border-emerald/40 text-emerald" : event.tone === "bad" ? "border-bordo-bright/50 text-bordo-bright" : "border-line text-gold";
  return (
    <div className={cx("flex items-start gap-2 rounded-md border bg-night/60 px-3 py-2 text-sm", tone)}>
      {event.kind === "roll" ? <Dices size={15} className="mt-0.5 shrink-0" /> : event.kind === "combat" || event.kind === "damage" ? <Swords size={15} className="mt-0.5 shrink-0" /> : <Sparkles size={15} className="mt-0.5 shrink-0" />}
      <div className="min-w-0">
        <p className="font-medium text-parchment">{event.title}</p>
        {event.detail && <p className="text-xs text-text-muted">{event.detail}</p>}
      </div>
    </div>
  );
}

/** Son olaydan kısa ses efekti türü (yalnızca ses açıksa çalar). */
function effectOf(view: AdventureView) {
  const last = view.transcript[view.transcript.length - 1];
  const ev = last?.event;
  if (!ev) return null;
  if (ev.kind === "roll") return { id: last.id, kind: "dice" as const };
  if (ev.kind === "damage") return { id: last.id, kind: "hit" as const };
  if (ev.kind === "info" && ev.title.startsWith("Haritaya eklendi")) return { id: last.id, kind: "reveal" as const };
  return null;
}

export function AdventureSidebar({ view, volumes }: { view: AdventureView; volumes: Volumes }) {
  const c = view.character;
  const lastId = view.transcript[view.transcript.length - 1]?.id;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const effect = useMemo(() => effectOf(view), [lastId]);
  return (
    <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
      {view.scene && <SceneAtmosphere scene={view.combat ? { ...view.scene, mood: "combat" } : view.scene} volumes={volumes} effect={effect} />}
      {view.map && <AdventureMap map={view.map} currentId={view.scene?.placeId ?? null} />}

      {c && (
        <Panel className="p-4">
          <PanelTitle icon={<Heart size={14} />} action={<Link href={`/characters/${c.id}`} className="text-xs text-gold hover:text-gold-bright">Sayfa →</Link>}>{c.name}</PanelTitle>
          <div className="flex items-center gap-3">
            <div className={cx("w-20 shrink-0 overflow-hidden rounded-lg border shadow-lg transition-[filter] duration-700", c.currentHp === 0 ? "border-bordo-bright/60 grayscale" : c.currentHp <= c.maxHp / 4 ? "border-ember/60" : "border-gold-dim/50")}>
              <CharacterSketch character={{ ...c.portrait, name: c.name, classKey: c.classKey }} detail className="block h-auto w-full" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-text-muted">Can Puanı</span>
                <span className="font-display text-parchment">{c.currentHp}/{c.maxHp}{c.tempHp ? <span className="text-arcane"> +{c.tempHp}</span> : null}</span>
              </div>
              <Meter value={c.currentHp} max={c.maxHp} tone={c.currentHp <= c.maxHp / 4 ? "ember" : "emerald"} className="mt-1" />
              <p className="mt-1.5 text-[11px] text-text-faint">{c.currentHp === 0 ? "Bilinçsiz" : c.currentHp <= c.maxHp / 4 ? "Ağır yaralı" : c.currentHp < c.maxHp ? "Yaralı" : "Sağlıklı"}</p>
            </div>
          </div>
          {c.currentHp === 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-ember"><Skull size={12} /> Ölüm kurtarmaları: {c.deathSaveSuccesses} ✓ / {c.deathSaveFailures} ✗</p>
          )}
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <div><dt className="text-text-faint">Seviye</dt><dd className="font-display text-parchment">{c.level}</dd></div>
            <div><dt className="text-text-faint">XP</dt><dd className="font-display text-parchment">{c.xp}</dd></div>
            <div><dt className="text-text-faint">Altın</dt><dd className="font-display text-parchment">{c.gp}</dd></div>
          </dl>
          {c.slots.length > 0 && (
            <div className="mt-3">
              <p className="mb-1 text-xs text-text-faint">Büyü yuvaları</p>
              <div className="flex flex-wrap gap-1.5">
                {c.slots.map((s) => <Badge key={s.level} tone="arcane"><Sparkles size={10} /> {s.level}. sv {s.left}/{s.max}</Badge>)}
              </div>
            </div>
          )}
          {c.conditions.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">{c.conditions.map((x) => <Badge key={x} tone="ember">{x}</Badge>)}</div>
          )}
        </Panel>
      )}

      {view.quests.length > 0 && (
        <Panel className="p-4">
          <PanelTitle icon={<ScrollText size={14} />}>Görevler</PanelTitle>
          <ul className="space-y-2.5 text-sm">
            {view.quests.map((q) => (
              <li key={q.id}>
                <p className="flex items-center gap-2">
                  <span className={cx(q.status === "active" ? "text-parchment" : "text-text-muted", q.status === "failed" && "line-through")}>{q.name}</span>
                  {q.status !== "active" && <Badge tone={q.status === "completed" ? "emerald" : "bordo"}>{q.status === "completed" ? "Tamamlandı" : "Başarısız"}</Badge>}
                  {q.kind === "main" && q.status === "active" && <Badge tone="gold">Ana</Badge>}
                </p>
                {q.summary && q.status === "active" && <p className="text-xs text-text-faint">{q.summary}</p>}
                {q.status === "active" && (
                  <ul className="mt-1 space-y-0.5">
                    {q.objectives.map((o) => (
                      <li key={o.id} className={cx("flex items-start gap-1.5 text-xs", o.done ? "text-text-faint line-through" : "text-text-muted")}>
                        {o.done ? <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-emerald" /> : <Circle size={12} className="mt-0.5 shrink-0" />}
                        {o.description}{o.optional && " (isteğe bağlı)"}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {(view.npcs.length > 0 || (view.scene?.npcs?.length ?? 0) > 0) && (
        <Panel className="p-4">
          <PanelTitle icon={<Users size={14} />}>Tanıdıklar</PanelTitle>
          {view.scene?.npcs && view.scene.npcs.length > 0 && <p className="mb-2 text-xs text-text-faint">Burada: {view.scene.npcs.map((n) => n.name).join(", ")}</p>}
          <ul className="space-y-1 text-sm">
            {view.npcs.map((n) => (
              <li key={n.id} className="flex items-center gap-2">
                <span className="text-parchment">{n.name}</span>
                {n.occupation && <span className="truncate text-xs text-text-faint">{n.occupation}</span>}
                <Badge tone={n.attitude === "friendly" || n.attitude === "helpful" ? "emerald" : n.attitude === "hostile" || n.attitude === "unfriendly" ? "bordo" : "default"} className="ml-auto">{n.label}</Badge>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {view.combat && (
        <Panel className="border-bordo-bright/40 p-4">
          <PanelTitle icon={<Swords size={14} />}>Savaş · Tur {view.combat.round}</PanelTitle>
          <ol className="space-y-1.5">
            {view.combat.combatants.map((x) => (
              <li key={x.id} className={cx("flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm", x.isActive ? "border-gold-dim bg-gold/10" : "border-transparent", x.statusKey === "down" && "opacity-50")}>
                <span className="w-6 text-center font-display text-xs text-text-faint">{x.initiative}</span>
                {x.kind === "character" ? <Shield size={13} className="text-emerald" /> : <Flame size={13} className="text-bordo-bright" />}
                <span className={cx("flex-1 truncate", x.isActive ? "text-parchment" : "text-text-muted")}>{x.name}</span>
                <span className="text-[11px] text-text-faint">{x.hp != null ? `${x.hp}/${x.maxHp}` : x.status}</span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[11px] text-text-faint">Düşmanların tam CP değerleri gizlidir.</p>
        </Panel>
      )}

      <Panel className="p-4 text-sm">
        <PanelTitle icon={<ScrollText size={14} />}>Kayıtlar</PanelTitle>
        <div className="flex flex-col gap-1.5">
          {c && <Link href={`/journal?character=${c.id}`} className="text-gold hover:text-gold-bright">Macera günlüğü →</Link>}
          <Link href="/dice" className="text-gold hover:text-gold-bright">Zar geçmişi →</Link>
        </div>
      </Panel>
    </aside>
  );
}
