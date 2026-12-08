"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { EyeOff } from "lucide-react";
import type { DiceRoll } from "@prisma/client";
import { Button, Field, Input, Panel, PanelTitle, Select } from "@/components/ui";
import { DIE_SIDES, formatModifier } from "@/engine/dice";

type Characters = { id: string; name: string }[];

export function DiceTray({ characters, history }: { characters: Characters; history: DiceRoll[] }) {
  const router = useRouter();
  const [count, setCount] = useState(1);
  const [sides, setSides] = useState<number>(20);
  const [mod, setMod] = useState(0);
  const [adv, setAdv] = useState<"none" | "advantage" | "disadvantage">("none");
  const [reason, setReason] = useState("");
  const [dc, setDc] = useState("");
  const [characterId, setCharacterId] = useState("");
  const [hidden, setHidden] = useState(false);
  const [custom, setCustom] = useState("");
  const [last, setLast] = useState<DiceRoll | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [spin, setSpin] = useState(0);

  const notation = custom.trim() || `${count}d${sides}${mod ? formatModifier(mod) : ""}`;

  async function roll() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/dice/roll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notation, reason: reason || undefined, advantage: adv, rollType: sides === 20 && !custom ? "check" : "custom",
          targetDc: dc ? Number(dc) : undefined, characterId: characterId || undefined, isHidden: hidden,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setLast(json.roll);
      setSpin((s) => s + 1);
      router.refresh();
    } catch (e) {
      setError((e as Error).message || "Atış yapılamadı");
    } finally {
      setBusy(false);
    }
  }

  const terms = (last?.rolls ?? []) as { die: number; results: number[]; kept: number[] }[];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Panel ornate className="p-5 sm:p-7">
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {DIE_SIDES.map((d) => (
            <button key={d} onClick={() => { setSides(d); setCustom(""); }}
              className={clsx("font-display rounded-lg border py-3 text-lg transition-all", sides === d && !custom ? "border-gold bg-gold/10 text-gold-bright shadow-[0_0_20px_-8px_rgba(201,164,92,0.8)]" : "border-line text-text-muted hover:border-line-strong hover:text-parchment")}>
              d{d === 100 ? "%" : d}
            </button>
          ))}
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Field label="Zar sayısı"><Input type="number" min={1} max={100} value={count} onChange={(e) => setCount(Math.max(1, Math.min(100, Number(e.target.value))))} /></Field>
          <Field label="Değiştirici"><Input type="number" value={mod} onChange={(e) => setMod(Number(e.target.value) || 0)} /></Field>
          <Field label="Hedef KS (isteğe bağlı)"><Input type="number" min={1} max={40} value={dc} onChange={(e) => setDc(e.target.value)} /></Field>
          <Field label="Serbest ifade" hint="ör. 2d6+1d4+3, 4d6dl1, 2d20kh1" className="sm:col-span-2"><Input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder={notation} /></Field>
          <Field label="Atan">
            <Select value={characterId} onChange={(e) => setCharacterId(e.target.value)}>
              <option value="">Kendim</option>
              {characters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Sebep" className="sm:col-span-2"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="ör. Kilidi açmaya çalışıyorum" maxLength={120} /></Field>
          <label className="flex items-end gap-2 pb-2 text-sm text-text-muted">
            <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} className="accent-[#c9a45c]" />
            <EyeOff size={14} /> Gizli (DM) atış
          </label>
        </div>
        {(sides === 20 && !custom && count === 1) && (
          <div className="mt-4 flex gap-2 text-sm">
            {([["none", "Normal"], ["advantage", "Avantaj"], ["disadvantage", "Dezavantaj"]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setAdv(k)} className={clsx("rounded-full border px-3 py-1", adv === k ? "border-gold text-gold-bright" : "border-line text-text-muted")}>{l}</button>
            ))}
          </div>
        )}
        <div className="mt-6 flex items-center gap-4">
          <Button onClick={roll} disabled={busy} className="px-8 py-3 text-base">At: {notation}</Button>
          {error && <span className="text-sm text-danger">{error}</span>}
        </div>

        {last && (
          <div key={spin} className="mt-8 flex flex-col items-center rounded-xl border border-line bg-night/60 p-6 text-center">
            <div className={clsx("font-display grid h-28 w-28 place-items-center rounded-2xl border-2 text-5xl [animation:dice-tumble_0.6s_ease-out]",
              last.natural === 20 ? "border-gold text-gold-bright shadow-[0_0_40px_-6px_rgba(230,196,126,0.9)]" : last.natural === 1 ? "border-danger text-danger" : "border-line-strong text-parchment")}>
              {last.total}
            </div>
            <p className="mt-3 text-sm text-text-muted">
              {terms.map((t, i) => <span key={i} className="mr-2">d{Math.abs(t.die)}: [{t.results.map((r, j) => <span key={j} className={clsx(!t.kept.includes(r) && "text-text-faint line-through")}>{j ? ", " : ""}{r}</span>)}]</span>)}
              {last.modifier ? formatModifier(last.modifier) : ""}
            </p>
            {last.natural === 20 && <p className="font-display mt-1 text-gold-bright">Doğal 20!</p>}
            {last.natural === 1 && <p className="font-display mt-1 text-danger">Doğal 1…</p>}
            {last.success != null && <p className={clsx("font-display mt-2 text-lg", last.success ? "text-emerald" : "text-danger")}>{last.success ? "Başarılı" : "Başarısız"} (KS {last.targetDc})</p>}
          </div>
        )}
      </Panel>

      <Panel className="p-4">
        <PanelTitle>Atış Kaydı</PanelTitle>
        {history.length === 0 ? <p className="text-sm text-text-faint">Henüz atış yok.</p> : (
          <ul className="space-y-2.5">
            {history.map((r) => (
              <li key={r.id} className="text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-parchment">{r.reason ?? r.notation}{r.isHidden && <EyeOff size={11} className="ml-1 inline text-text-faint" />}</span>
                  <span className={clsx("font-display text-lg", r.natural === 20 ? "text-gold-bright" : r.natural === 1 ? "text-danger" : r.success === false ? "text-text-muted" : "text-parchment")}>{r.total}</span>
                </div>
                <p className="text-[11px] text-text-faint">{r.actor} · {r.notation}{r.advantage !== "none" ? ` · ${r.advantage === "advantage" ? "avantaj" : "dezavantaj"}` : ""}{r.targetDc ? ` · KS ${r.targetDc}` : ""} · {new Date(r.createdAt).toLocaleTimeString("tr", { hour: "2-digit", minute: "2-digit" })}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
