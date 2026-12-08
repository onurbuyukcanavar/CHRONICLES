"use client";
// AI DM ve Hazır Macera ekranlarının ortak parçaları: anlatım kayıtları, olay kartları ve yan panel.
import Link from "next/link";
import { CloudFog, Dices, Flame, Heart, MapPin, Moon, ScrollText, Shield, Skull, Sparkles, Sun, Swords } from "lucide-react";
import { Badge, Meter, Panel, PanelTitle, cx } from "@/components/ui";
import type { AdventureView, TranscriptEntry } from "@/server/dm/state";
import type { PublicEvent } from "@/ai/loop";
import { Narration } from "./Narration";

const MOOD: Record<string, string> = { calm: "Sakin", mysterious: "Gizemli", tense: "Gergin", dangerous: "Tehlikeli", combat: "Savaş", festive: "Şenlikli", somber: "Kasvetli", eerie: "Ürkütücü" };
const LIGHT: Record<string, string> = { bright: "Aydınlık", dim: "Loş", dark: "Karanlık" };
const TIME: Record<string, string> = { dawn: "Şafak", morning: "Sabah", noon: "Öğle", afternoon: "İkindi", dusk: "Alacakaranlık", night: "Gece", midnight: "Gece yarısı" };

export function Entry({ entry }: { entry: TranscriptEntry }) {
  if (entry.type === "player") {
    return (
      <li className="ml-auto max-w-[85%] rounded-lg border border-line bg-surface-2/70 px-4 py-2.5 text-sm text-parchment">
        <span className="sr-only">Sen: </span>
        {entry.text}
      </li>
    );
  }
  if (entry.type === "event" && entry.event) return <li><EventCard event={entry.event} /></li>;
  return <li><Narration text={entry.text ?? ""} /></li>;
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

export function AdventureSidebar({ view }: { view: AdventureView }) {
  const c = view.character;
  return (
    <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
      {view.scene && (
        <Panel className="p-4">
          <PanelTitle icon={<MapPin size={14} />}>Sahne</PanelTitle>
          <p className="font-display text-parchment">{view.scene.title}</p>
          <p className="text-sm text-text-muted">{view.scene.location}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge tone={view.scene.mood === "combat" || view.scene.mood === "dangerous" ? "bordo" : "default"}>{MOOD[view.scene.mood] ?? view.scene.mood}</Badge>
            <Badge>{view.scene.lighting === "dark" ? <Moon size={11} /> : <Sun size={11} />} {LIGHT[view.scene.lighting] ?? view.scene.lighting}</Badge>
            <Badge>{TIME[view.scene.timeOfDay] ?? view.scene.timeOfDay}</Badge>
            {view.scene.weather && <Badge><CloudFog size={11} /> {view.scene.weather}</Badge>}
          </div>
        </Panel>
      )}

      {c && (
        <Panel className="p-4">
          <PanelTitle icon={<Heart size={14} />} action={<Link href={`/characters/${c.id}`} className="text-xs text-gold hover:text-gold-bright">Sayfa →</Link>}>{c.name}</PanelTitle>
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-text-muted">Can Puanı</span>
            <span className="font-display text-parchment">{c.currentHp}/{c.maxHp}{c.tempHp ? <span className="text-arcane"> +{c.tempHp}</span> : null}</span>
          </div>
          <Meter value={c.currentHp} max={c.maxHp} tone={c.currentHp <= c.maxHp / 4 ? "ember" : "emerald"} className="mt-1" />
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
