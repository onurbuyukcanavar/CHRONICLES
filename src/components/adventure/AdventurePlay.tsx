"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Dices, Send } from "lucide-react";
import { Button, ButtonLink, Panel, Textarea } from "@/components/ui";
import type { AdventureView } from "@/server/dm/state";
import type { PublicEvent } from "@/ai/loop";
import type { Volumes } from "@/audio/ambience";
import { AdventureSidebar, Entry, EventCard } from "./AdventureParts";
import { Narration } from "./Narration";

type StreamEvent =
  | { type: "text"; delta: string }
  | { type: "event"; event: PublicEvent }
  | { type: "notice"; message: string }
  | { type: "state"; view: AdventureView }
  | { type: "error"; message: string }
  | { type: "done" };

const MODE: Record<string, string> = { advantage: "Avantajlı", disadvantage: "Dezavantajlı" };

export function AdventurePlay({ initial, aiReady, volumes }: { initial: AdventureView; aiReady: boolean; volumes: Volumes }) {
  const [view, setView] = useState(initial);
  // Sayfa açıldığında var olan kayıtlar "eski" sayılır; yeni gelenler sayfa çevirme ve eskiz çizme efektiyle belirir.
  // Yeni başlamış bir macerada ilk sahne de efektle açılır.
  const [seenIds] = useState(() => new Set(initial.transcript.length <= 3 ? [] : initial.transcript.map((t) => t.id)));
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
      if (res?.ok && !busyRef.current) setView((await res.json()) as AdventureView);
    }, 6000);
    return () => clearInterval(t);
  }, [view.id, view.live, view.status]);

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
            <p className="font-display text-xs uppercase tracking-[0.25em] text-gold-dim">Serbest Macera · AI DM</p>
            <h1 className="font-display text-gilded break-words text-2xl font-semibold sm:text-3xl">{view.title}</h1>
          </div>
          <ButtonLink href="/adventure" variant="ghost">← Maceralar</ButtonLink>
        </header>

        {!aiReady && (
          <Panel className="mb-4 border-ember/40 p-4 text-sm text-text-muted">
            Bu maceranın AI anlatıcısı şu anda kullanılamıyor (anahtar yok ya da yerel model kapalı). Kayıtlı anlatımı okuyabilirsin; devam etmek için <Link href="/settings" className="text-gold hover:text-gold-bright">Ayarlar</Link>&apos;ı kontrol et.
          </Panel>
        )}

        <Panel ornate className="p-4 sm:p-6">
          <ol className="space-y-5" aria-live="polite">
            {view.transcript.map((t) => <Entry key={t.id} entry={t} fresh={!seenIds.has(t.id)} />)}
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

      <AdventureSidebar view={view} volumes={volumes} />
    </div>
  );
}
