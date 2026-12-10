"use client";
// Kurşun kalem eskiz çerçevesi: krem kâğıt, el titremesi + grafit dokusu filtresi, tarama desenleri ve
// hafif suluboya tuşları. Çizimler bu bağlamdaki <Ink>, <Shade>, <Fill>, <Wash>, <Erase> parçalarıyla yapılır.
import { createContext, useContext, useId, type ReactNode } from "react";

export const PAPER = "#ebe1ca";
export const GRAPHITE = "#2b241c";

type Ids = { pencil: string; soft: string; hatch: string; hatchDense: string; blur: string; paper: string; vignette: string };
const SketchCtx = createContext<Ids | null>(null);

function useIds(): Ids {
  const ids = useContext(SketchCtx);
  if (!ids) throw new Error("Eskiz parçaları <SketchSvg> içinde kullanılmalı");
  return ids;
}

/** Çizgi: kalem darbesi. */
export function Ink({ d, w = 1, o = 0.85 }: { d: string; w?: number; o?: number }) {
  const ids = useIds();
  return <path className="sk-ink" pathLength={1} d={d} fill="none" stroke={GRAPHITE} strokeWidth={w} strokeOpacity={o} strokeLinecap="round" strokeLinejoin="round" filter={`url(#${ids.pencil})`} />;
}

/** Açık gölge çizgileri (tarama, doku). */
export function Shade({ d, w = 0.5, o = 0.45 }: { d: string; w?: number; o?: number }) {
  const ids = useIds();
  return <path className="sk-shade" pathLength={1} d={d} fill="none" stroke={GRAPHITE} strokeWidth={w} strokeOpacity={o} strokeLinecap="round" filter={`url(#${ids.soft})`} />;
}

/** Kapalı bir şekli tarama deseniyle doldurur (koyu bölgeler). */
export function Fill({ d, dense = false, o = 0.7 }: { d: string; dense?: boolean; o?: number }) {
  const ids = useIds();
  return <path className="sk-fill" d={d} fill={`url(#${dense ? ids.hatchDense : ids.hatch})`} fillOpacity={o} stroke="none" filter={`url(#${ids.soft})`} />;
}

/** Suluboya tuşu: yumuşak, bulanık renk lekesi (ışık, ateş, şafak). */
export function Wash({ cx, cy, r, color, o = 0.35 }: { cx: number; cy: number; r: number; color: string; o?: number }) {
  const ids = useIds();
  return <circle className="sk-wash" cx={cx} cy={cy} r={r} fill={color} fillOpacity={o} filter={`url(#${ids.blur})`} style={{ mixBlendMode: "multiply" }} />;
}

/** Silgi: kâğıt rengiyle örter (sis, ön plan nesnesinin arkasını temizleme). */
export function Erase({ d, o = 1 }: { d: string; o?: number }) {
  const ids = useIds();
  return <path d={d} fill={PAPER} fillOpacity={o} filter={`url(#${ids.blur})`} />;
}

/** Kâğıt rengiyle keskin örtü (bulanıklaştırmadan). */
export function Mask({ d }: { d: string }) {
  return <path d={d} fill={PAPER} stroke="none" />;
}

/** Çocukları verilen şeklin içine kırpar (gölge taramasını bir yüzeye sınırlamak için). */
export function Clip({ d, children }: { d: string; children: ReactNode }) {
  const id = "skc" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <>
      <defs><clipPath id={id}><path d={d} /></clipPath></defs>
      <g clipPath={`url(#${id})`}>{children}</g>
    </>
  );
}

/** Kâğıt rengi parlama noktası (gözde ışık). */
export function Highlight({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return <circle cx={cx} cy={cy} r={r} fill="#f7f0de" />;
}

export function SketchSvg({ width, height, label, children, className, view }: { width: number; height: number; label: string; children?: ReactNode; className?: string; /** Yakınlaştırılmış görünüm [x, y, w, h] */ view?: readonly [number, number, number, number] }) {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, "");
  const ids: Ids = {
    pencil: `sk${raw}p`, soft: `sk${raw}s`, hatch: `sk${raw}h`, hatchDense: `sk${raw}hd`, blur: `sk${raw}b`, paper: `sk${raw}pp`, vignette: `sk${raw}v`,
  };
  return (
    <svg viewBox={view ? view.join(" ") : `0 0 ${width} ${height}`} role="img" aria-label={label} className={className} preserveAspectRatio="xMidYMid slice">
      <defs>
        <filter id={ids.pencil} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="wob" />
          <feDisplacementMap in="SourceGraphic" in2="wob" scale="1.4" xChannelSelector="R" yChannelSelector="G" result="moved" />
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="3" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.4 1.45" result="mask" />
          <feComposite in="moved" in2="mask" operator="in" />
        </filter>
        <filter id={ids.soft} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="1" seed="11" result="wob" />
          <feDisplacementMap in="SourceGraphic" in2="wob" scale="1.1" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id={ids.blur} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <filter id={ids.paper} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="3" seed="5" />
          <feColorMatrix type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.35  0 0 0 0 0.24  0 0 0 0.09 0" />
        </filter>
        <pattern id={ids.hatch} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
          <line x1="0" y1="0" x2="0" y2="4" stroke={GRAPHITE} strokeWidth="0.7" strokeOpacity="0.75" />
        </pattern>
        <pattern id={ids.hatchDense} width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
          <line x1="0" y1="0" x2="0" y2="2.6" stroke={GRAPHITE} strokeWidth="0.8" strokeOpacity="0.85" />
        </pattern>
        <radialGradient id={ids.vignette} cx="50%" cy="50%" r="75%">
          <stop offset="60%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#5a4630" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <rect width={width} height={height} fill={PAPER} />
      <rect width={width} height={height} filter={`url(#${ids.paper})`} />
      <SketchCtx.Provider value={ids}>{children}</SketchCtx.Provider>
      <rect x={view?.[0]} y={view?.[1]} width={view?.[2] ?? width} height={view?.[3] ?? height} fill={`url(#${ids.vignette})`} pointerEvents="none" />
    </svg>
  );
}
