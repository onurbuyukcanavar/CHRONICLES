"use client";
// Yazdırılabilir / PNG olarak indirilebilir tek sayfalık karakter kartı. Kartın tamamı tek bir SVG'dir:
// tarayıcıda canvas'a çizilip PNG'ye çevrilir (sunucuya bir şey gönderilmez).
import { useMemo, useRef, useState } from "react";
import { Download, Printer } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui";
import { CharacterDrawing } from "@/components/sketch/CharacterSketch";
import { GRAPHITE, Ink, Shade, SketchSvg } from "@/components/sketch/SketchFrame";
import { portraitFeatures, type PortraitInput } from "@/lib/portrait";
import { rng, wobble } from "@/lib/sketch";

export interface CardData {
  id: string;
  name: string;
  subtitle: string;
  portrait: PortraitInput;
  stats: { label: string; value: string }[];
  abilities: { short: string; score: number; mod: string }[];
  notes: { label: string; text: string }[];
}

const CW = 600;
const CH = 850;
const SERIF = "Georgia, 'Times New Roman', serif";

/** Basit satır kaydırma (SVG metni kendiliğinden kaymaz). */
export function wrapText(text: string, max: number, lines: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const out: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > max) {
      if (cur) out.push(cur);
      cur = w;
      if (out.length === lines) break;
    } else cur = (cur + " " + w).trim();
  }
  if (out.length < lines && cur) out.push(cur);
  if (out.length === lines && words.join(" ").length > out.join(" ").length) out[lines - 1] = out[lines - 1].replace(/[,.;:]?\s*\S*$/, "") + "…";
  return out;
}

function Card({ data }: { data: CardData }) {
  const f = useMemo(() => portraitFeatures(data.portrait), [data.portrait]);
  const r = rng(f.seed + 1);
  const frame = (m: number) => wobble([[m, m], [CW - m, m], [CW - m, CH - m], [m, CH - m], [m, m]], r, 0.6);
  const statW = 96;
  const statX0 = (CW - data.stats.length * statW - (data.stats.length - 1) * 8) / 2;
  const abW = 78;
  const abX0 = (CW - 6 * abW - 5 * 8) / 2;
  let y = 690;
  return (
    <>
      <Ink d={frame(16)} w={1.6} />
      <Shade d={frame(24)} w={0.8} o={0.6} />
      <text x={CW / 2} y={72} textAnchor="middle" fontFamily={SERIF} fontSize={40} fontWeight={600} fill={GRAPHITE}>{data.name}</text>
      <text x={CW / 2} y={102} textAnchor="middle" fontFamily={SERIF} fontSize={17} fontStyle="italic" fill="#5a4630">{data.subtitle}</text>
      <Shade d={wobble([[170, 116], [430, 116]], r, 0.4)} o={0.6} w={0.7} />
      {/* portre */}
      <svg x={170} y={130} width={260} height={325} viewBox="16 12 88 110">
        <CharacterDrawing features={f} detail />
      </svg>
      <Ink d={wobble([[170, 130], [430, 130], [430, 455], [170, 455], [170, 130]], r, 0.5)} w={1.2} />
      {/* temel değerler */}
      {data.stats.map((s, i) => {
        const x = statX0 + i * (statW + 8);
        return (
          <g key={s.label}>
            <Ink d={wobble([[x, 478], [x + statW, 478], [x + statW, 538], [x, 538], [x, 478]], r, 0.4)} w={1} />
            <text x={x + statW / 2} y={496} textAnchor="middle" fontFamily={SERIF} fontSize={11} letterSpacing={1} fill="#5a4630">{s.label.toLocaleUpperCase("tr")}</text>
            <text x={x + statW / 2} y={527} textAnchor="middle" fontFamily={SERIF} fontSize={24} fontWeight={600} fill={GRAPHITE}>{s.value}</text>
          </g>
        );
      })}
      {/* yetenek puanları */}
      {data.abilities.map((a, i) => {
        const x = abX0 + i * (abW + 8);
        return (
          <g key={a.short}>
            <Ink d={wobble([[x, 556], [x + abW, 556], [x + abW, 640], [x, 640], [x, 556]], r, 0.4)} w={1} />
            <text x={x + abW / 2} y={574} textAnchor="middle" fontFamily={SERIF} fontSize={12} letterSpacing={1.5} fill="#5a4630">{a.short}</text>
            <text x={x + abW / 2} y={606} textAnchor="middle" fontFamily={SERIF} fontSize={26} fontWeight={600} fill={GRAPHITE}>{a.mod}</text>
            <text x={x + abW / 2} y={630} textAnchor="middle" fontFamily={SERIF} fontSize={13} fill="#5a4630">{a.score}</text>
          </g>
        );
      })}
      <Shade d={wobble([[60, 664], [540, 664]], r, 0.4)} o={0.5} w={0.7} />
      {/* notlar */}
      {data.notes.map((n) => {
        const lines = wrapText(n.text, 74, 2);
        const block = (
          <g key={n.label}>
            <text x={60} y={y} fontFamily={SERIF} fontSize={13} fontWeight={700} fill={GRAPHITE}>{n.label}</text>
            {lines.map((l, i) => <text key={i} x={60} y={y + 18 + i * 17} fontFamily={SERIF} fontSize={13.5} fill="#3a2f24">{l}</text>)}
          </g>
        );
        y += 24 + lines.length * 17;
        return y > CH - 40 ? null : block;
      })}
      <text x={CW / 2} y={CH - 32} textAnchor="middle" fontFamily={SERIF} fontSize={10} letterSpacing={2} fill="#8a7458">CHRONICLES · D&amp;D 5.2 SRD</text>
    </>
  );
}

function slug(name: string): string {
  return name.toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "karakter";
}

export function CharacterCard({ data }: { data: CardData }) {
  const box = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function downloadPng() {
    const svg = box.current?.querySelector("svg");
    if (!svg) return;
    setBusy(true);
    setError(null);
    try {
      const clone = svg.cloneNode(true) as SVGSVGElement;
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      clone.setAttribute("width", String(CW));
      clone.setAttribute("height", String(CH));
      const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml;charset=utf-8" }));
      try {
        const img = new Image();
        await new Promise<void>((ok, fail) => { img.onload = () => ok(); img.onerror = () => fail(new Error("Kart görüntüye çevrilemedi")); img.src = url; });
        const scale = 2;
        const canvas = document.createElement("canvas");
        canvas.width = CW * scale;
        canvas.height = CH * scale;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Tarayıcı çizim yüzeyi açamadı");
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, CW, CH);
        const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
        if (!blob) throw new Error("PNG oluşturulamadı");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${slug(data.name)}-kart.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <ButtonLink href={`/characters/${data.id}`} variant="ghost">← Karakter sayfası</ButtonLink>
        <span className="flex-1" />
        <Button variant="secondary" onClick={() => window.print()}><Printer size={15} /> Yazdır / PDF</Button>
        <Button onClick={downloadPng} disabled={busy}><Download size={15} /> {busy ? "Hazırlanıyor…" : "PNG indir"}</Button>
      </div>
      {error && <p role="alert" className="mb-3 rounded-md border border-bordo-bright/50 bg-bordo/30 p-3 text-sm text-parchment print:hidden">{error}</p>}
      <div ref={box} className="overflow-hidden rounded-lg shadow-2xl print:rounded-none print:shadow-none">
        <SketchSvg width={CW} height={CH} label={`${data.name} — karakter kartı`} className="block h-auto w-full">
          <Card data={data} />
        </SketchSvg>
      </div>
    </div>
  );
}
