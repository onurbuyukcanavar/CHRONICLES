"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CloudFog, Dices, Flame, Heart, MapPin, ScrollText, Send, Shield, Skull, Sparkles, Swords, Sun, Moon } from "lucide-react";
import { Badge, Button, ButtonLink, Meter, Panel, PanelTitle, Textarea, cx } from "@/components/ui";
import type { AdventureView, TranscriptEntry } from "@/server/dm/state";
import type { PublicEvent } from "@/ai/loop";
import { Narration } from "./Narration";

type StreamEvent =
  | { type: "text"; delta: string }
  | { type: "event"; event: PublicEvent }
  | { type: "notice"; message: string }
  | { type: "state"; view: AdventureView }
  | { type: "error"; message: string }
  | { type: "done" };

const MOOD: Record<string, string> = { calm: "Sakin", mysterious: "Gizemli", tense: "Gergin", dangerous: "Tehlikeli", combat: "Savaş", festive: "Şenlikli", somber: "Kasvetli", eerie: "Ürkütücü" };
const LIGHT: Record<string, string> = { bright: "Aydınlık", dim: "Loş", dark: "Karanlık" };
const TIME: Record<string, string> = { dawn: "Şafak", morning: "Sabah", noon: "Öğle", afternoon: "İkindi", dusk: "Alacakaranlık", night: "Gece", midnight: "Gece yarısı" };
const MODE: Record<string, string> = { advantage: "Avantajlı", disadvantage: "Dezavantajlı" };

export function AdventurePlay({ initial, aiReady }: { initial: AdventureView; aiReady: boolean }) {
  const [view, setView] = useState(initial);
  const [live, setLive] = useState<{ text: string; events: PublicEvent[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const openedRef = useRef(false);

  const stream = useCallback(async (url: string, body?: unknown) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    setLive({ text: "", events: [] });
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "İstek başarısız oldu");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line) as StreamEvent;
          if (ev.type === "text") setLive((l) => (l ? { ...l, text: l.text + ev.delta } : l));
          else if (ev.type === "event") setLive((l) => (l ? { ...l, events: [...l.events, ev.event] } : l));
          else if (ev.type === "notice") setNotice(ev.message);
          else if (ev.type === "error") setError(ev.message);
          else if (ev.type === "state") {
            setView(ev.view);
            setLive(null);
          }
        }
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLive(null);
      setBusy(false);
    }
  }, []);

  // Yeni macera: açılış anlatımını otomatik iste
  useEffect(() => {
    if (!openedRef.current && aiReady && view.transcript.length === 0 && !view.rollRequest && view.status === "active") {
      openedRef.current = true;
      void stream(`/api/adventures/${view.id}/turn`, { opening: true });
    }
  }, [aiReady, stream, view.id, view.rollRequest, view.status, view.transcript.length]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [view.transcript.length, live?.text, live?.events.length, view.rollRequest]);

  function send(e?: React.FormEvent) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    setView((v) => ({ ...v, transcript: [...v.transcript, { id: `local-${Date.now()}`, type: "player", text, at: new Date().toISOString() }] }));
    void stream(`/api/adventures/${view.id}/turn`, { action: text });
  }

  const canAct = aiReady && !busy && !view.rollRequest && view.status === "active";
  const c = view.character;

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <section aria-label="Anlatım" className="min-w-0">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display text-xs uppercase tracking-[0.25em] text-gold-dim">Solo Macera</p>
            <h1 className="font-display text-gilded break-words text-2xl font-semibold sm:text-3xl">{view.title}</h1>
          </div>
          <ButtonLink href="/adventure" variant="ghost">← Maceralar</ButtonLink>
        </header>

        {!aiReady && (
          <Panel className="mb-4 border-ember/40 p-4 text-sm text-text-muted">
            AI DM şu anda kullanılamıyor (anahtar yok veya sağlayıcı desteklenmiyor). Kayıtlı anlatımı okuyabilirsin; devam etmek için <Link href="/settings" className="text-gold hover:text-gold-bright">Ayarlar</Link>&apos;dan Anthropic Claude yapılandır.
          </Panel>
        )}

        <Panel ornate className="p-4 sm:p-6">
          <ol className="space-y-5" aria-live="polite">
            {view.transcript.map((t) => <Entry key={t.id} entry={t} />)}
            {live && (
              <li className="space-y-3">
                {live.events.map((ev, i) => <EventCard key={i} event={ev} />)}
                {live.text ? <Narration text={live.text} /> : <p className="font-prose animate-pulse text-lg text-text-faint">Anlatıcı düşünüyor…</p>}
              </li>
            )}
            {view.transcript.length === 0 && !live && <li className="text-sm text-text-faint">Macera henüz başlamadı.</li>}
          </ol>

          {notice && <p className="mt-4 rounded-md border border-line bg-night/50 p-3 text-sm text-parchment-dim">{notice}</p>}
          {error && <p role="alert" className="mt-4 rounded-md border border-bordo-bright/50 bg-bordo/30 p-3 text-sm text-parchment">{error}</p>}

          {view.rollRequest && !busy && (
            <div className="mt-6 rounded-lg border border-gold-dim bg-gradient-to-b from-surface-2 to-night p-4 text-center animate-rise">
              <p className="font-display text-sm uppercase tracking-widest text-gold">Zar Zamanı</p>
              <p className="font-display mt-1 text-xl text-parchment">{view.rollRequest.label}{view.rollRequest.target ? ` → ${view.rollRequest.target}` : ""}</p>
              <p className="mt-1 text-sm text-text-muted">{view.rollRequest.reason}</p>
              <p className="mt-2 text-xs text-text-faint">
                d20{view.rollRequest.modifier != null && view.rollRequest.kind !== "death" ? ` ${view.rollRequest.modifier >= 0 ? "+" : ""}${view.rollRequest.modifier}` : ""}
                {MODE[view.rollRequest.mode] ? ` · ${MODE[view.rollRequest.mode]}` : ""}
              </p>
              <Button className="mt-4" onClick={() => stream(`/api/adventures/${view.id}/roll`)} disabled={!aiReady}>
                <Dices size={16} /> Zarı At
              </Button>
            </div>
          )}
          <div ref={bottomRef} />
        </Panel>

        <form onSubmit={send} className="mt-4">
          <label htmlFor="action" className="sr-only">Ne yaparsın?</label>
          <div className="flex items-end gap-2">
            <Textarea
              id="action"
              rows={2}
              value={input}
              maxLength={2000}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) send(e);
              }}
              placeholder={view.rollRequest ? "Önce istenen zarı at…" : busy ? "Anlatıcı yazıyor…" : "Ne yaparsın? (Enter: gönder, Shift+Enter: yeni satır)"}
              disabled={!canAct}
              className="flex-1"
            />
            <Button type="submit" disabled={!canAct || !input.trim()} aria-label="Eylemi gönder">
              <Send size={16} />
            </Button>
          </div>
          <p className="mt-1 text-[11px] text-text-faint">Serbest yaz: konuş, araştır, saldır, büyü yap. Sonuçları oyun motoru belirler.</p>
        </form>
      </section>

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
    </div>
  );
}

function Entry({ entry }: { entry: TranscriptEntry }) {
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

function EventCard({ event }: { event: PublicEvent }) {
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
