"use client";
// Karakterin görünüş alanlarından kodla çizilen kurşun kalem portre (baş ve omuzlar).
// Özellikler src/lib/portrait.ts ile çıkarılır; aynı karakter her zaman aynı eskizi alır.
import { useId, useMemo } from "react";
import { ellipse, hatch, rng, wobble, type Pt, type Rng } from "@/lib/sketch";
import { portraitFeatures, type PortraitFeatures, type PortraitInput } from "@/lib/portrait";
import { Clip, Erase, Fill, Highlight, Ink, Mask, Shade, SketchSvg, Wash } from "./SketchFrame";

const W = 120;
const H = 150;
const HX = 60;
/** Özenli portrede baş ve omuzlara yakın kadraj (120:150 oranı korunur). */
const ZOOM = [16, 12, 88, 110] as const;

function poly(pts: readonly Pt[]): string {
  return "M" + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L") + " Z";
}
const mirror = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [2 * HX - x, y] as Pt);

function headSize(f: PortraitFeatures): { rx: number; ry: number; hy: number } {
  const base: Record<PortraitFeatures["species"], [number, number]> = {
    human: [16, 20], elf: [14.5, 21], dwarf: [18.5, 18.5], halfling: [16, 18], gnome: [15, 17],
    orc: [18, 20], goliath: [18, 21.5], tiefling: [15.5, 20], dragonborn: [15, 20],
  };
  const [rx, ry] = base[f.species];
  const hy = f.species === "halfling" || f.species === "gnome" ? 60 : f.species === "dwarf" ? 58 : 55;
  return { rx: rx * f.jaw * 1.12, ry: ry * 1.12, hy: hy + 2 };
}

function Body({ f, r, hy, ry }: { f: PortraitFeatures; r: Rng; hy: number; ry: number }) {
  const b = f.build === "broad" ? 48 : f.build === "slim" ? 34 : 41;
  const neckTop = hy + ry - 5;
  const nb = hy + ry + 10;
  const neckW = f.build === "broad" ? 9 : 7;
  const left: Pt[] = [[HX - neckW, nb], [HX - b * 0.6, nb + 6], [HX - b, nb + 18], [HX - b - 5, H + 2]];
  const shape = poly([...left, ...mirror(left).reverse()]);
  const parts: React.ReactNode[] = [];
  parts.push(<Mask key="m" d={shape + ` M${HX - b - 5} ${H} L${HX + b + 5} ${H} L${HX + b + 5} ${H + 4} L${HX - b - 5} ${H + 4} Z`} />);
  parts.push(<Ink key="sh" d={wobble(left, r, 0.6) + " " + wobble(mirror(left), r, 0.6)} w={1.1} />);
  parts.push(<Ink key="neck" d={wobble([[HX - neckW + 1, neckTop], [HX - neckW, nb + 1]], r, 0.3) + " " + wobble([[HX + neckW - 1, neckTop], [HX + neckW, nb + 1]], r, 0.3)} w={0.9} />);
  parts.push(<Shade key="ns" d={Array.from({ length: 5 }, (_, i) => wobble([[HX - neckW + 2 + i * 2.6, neckTop + 2], [HX - neckW + i * 2.6, nb - 1]], r, 0.2)).join(" ")} o={0.4} />);

  const collarV = wobble([[HX - neckW - 2, nb + 1], [HX, nb + 22], [HX + neckW + 2, nb + 1]], r, 0.4);
  const folds = Array.from({ length: 4 }, (_, i) => { const x = HX - b * 0.7 + i * (b * 0.45); return wobble([[x, nb + 20 + r() * 6], [x + (r() - 0.5) * 6, H]], r, 0.4); }).join(" ");
  switch (f.gear) {
    case "armor":
    case "plate": {
      const pad = (dir: 1 | -1, dy = 0) => ellipse(HX + dir * (b * 0.82), nb + 16 + dy, 13, 8, r, { from: Math.PI, to: Math.PI * 2, amp: 0.4 });
      parts.push(<Ink key="pad" d={[pad(-1), pad(1), f.gear === "plate" ? pad(-1, 5) + " " + pad(1, 5) : ""].join(" ")} w={1} />);
      parts.push(<Ink key="gorget" d={wobble([[HX - neckW - 6, nb + 4], [HX, nb + 9], [HX + neckW + 6, nb + 4]], r, 0.3) + " " + wobble([[HX - b * 0.45, nb + 20], [HX, nb + 30], [HX + b * 0.45, nb + 20]], r, 0.4)} w={0.9} />);
      parts.push(<Fill key="pf" d={poly([[HX + b * 0.65, nb + 16], [HX + b * 0.95, nb + 16], [HX + b + 3, H], [HX + b * 0.6, H]])} o={0.35} />);
      if (f.gear === "plate") parts.push(<Ink key="sym" d={ellipse(HX, nb + 40, 5, 5, r) + " " + wobble([[HX, nb + 33], [HX, nb + 47]], r, 0.2) + " " + wobble([[HX - 7, nb + 40], [HX + 7, nb + 40]], r, 0.2)} w={0.8} />);
      parts.push(<g key="rivets">{[-1, 1].flatMap((d) => [0, 1, 2].map((i) => <circle key={`${d}${i}`} cx={HX + d * (b * 0.82 - 8 + i * 8)} cy={nb + 11 + (i === 1 ? -2 : 0)} r={0.7} fill="#2b241c" />))}</g>);
      break;
    }
    case "fur": {
      const zig: Pt[] = [];
      for (let i = 0; i <= 22; i++) {
        const t = i / 22;
        const x = HX - b * 0.95 + t * b * 1.9;
        const y = nb + 10 - Math.sin(t * Math.PI) * 10 + (i % 2 ? 5 : 0);
        zig.push([x, y]);
      }
      parts.push(<Ink key="fur" d={wobble(zig, r, 0.6)} w={1} />);
      parts.push(<Shade key="furs" d={zig.map(([x, y]) => wobble([[x, y], [x + (r() - 0.5) * 4, y + 6 + r() * 5]], r, 0.3)).join(" ")} o={0.55} />);
      parts.push(<Ink key="strap" d={wobble([[HX - b * 0.6, nb + 14], [HX + b * 0.75, H]], r, 0.4) + " " + wobble([[HX - b * 0.6 + 6, nb + 12], [HX + b * 0.75 + 6, H]], r, 0.4)} w={0.9} />);
      break;
    }
    case "leather":
    case "ranger": {
      parts.push(<Ink key="col" d={wobble([[HX - neckW - 5, nb + 3], [HX - neckW - 3, nb - 6]], r, 0.3) + " " + wobble([[HX + neckW + 5, nb + 3], [HX + neckW + 3, nb - 6]], r, 0.3) + " " + collarV} w={0.9} />);
      parts.push(<Ink key="strap" d={wobble([[HX + b * 0.55, nb + 8], [HX - b * 0.75, H]], r, 0.4) + " " + wobble([[HX + b * 0.55 + 6, nb + 10], [HX - b * 0.75 + 6, H]], r, 0.4)} w={0.9} />);
      parts.push(<Ink key="buckle" d={wobble([[HX - 6, nb + 32], [HX, nb + 32], [HX, nb + 38], [HX - 6, nb + 38], [HX - 6, nb + 32]], r, 0.2)} w={0.8} />);
      if (f.gear === "ranger") {
        parts.push(<Ink key="bow" d={wobble([[HX + b + 4, nb - 30], [HX + b + 12, nb + 10], [HX + b + 6, H]], r, 0.4) + " " + wobble([[HX + b + 4, nb - 30], [HX + b + 6, H]], r, 0.2)} w={1} />);
        parts.push(<Ink key="quiver" d={[0, 1, 2].map((i) => { const x = HX - b * 0.55 - i * 5; const y = nb - 4 - i * 2; return wobble([[x, y + 10], [x - 3, y], [x - 6, y + 4]], r, 0.2) + " " + wobble([[x - 3, y], [x - 3, y + 14]], r, 0.2); }).join(" ")} w={0.8} />);
      }
      parts.push(<Fill key="lf" d={poly([[HX - b, nb + 18], [HX - b * 0.6, nb + 16], [HX - b * 0.7, H], [HX - b - 5, H]])} o={0.35} />);
      break;
    }
    case "ruff": {
      const ruff: Pt[] = [];
      for (let i = 0; i <= 16; i++) { const a = Math.PI * (i / 16); ruff.push([HX - Math.cos(a) * (neckW + 10), nb + 2 + Math.sin(a) * 7 + (i % 2 ? 3 : 0)]); }
      parts.push(<Ink key="ruff" d={wobble(ruff, r, 0.3)} w={0.9} />);
      parts.push(<Ink key="lute" d={wobble([[HX - b * 0.9, H], [HX - b * 0.55, nb - 22]], r, 0.3) + " " + wobble([[HX - b * 0.9 + 4, H], [HX - b * 0.55 + 4, nb - 22]], r, 0.3) + " " + wobble([[HX - b * 0.58, nb - 22], [HX - b * 0.48, nb - 30], [HX - b * 0.42, nb - 22]], r, 0.2)} w={0.9} />);
      parts.push(<Shade key="f" d={folds} o={0.4} />);
      break;
    }
    case "wrap": {
      parts.push(<Ink key="wrap" d={wobble([[HX - neckW - 4, nb + 1], [HX + 6, nb + 30], [HX + b * 0.6, H]], r, 0.4) + " " + wobble([[HX + neckW + 4, nb + 1], [HX - 2, nb + 22]], r, 0.4) + " " + wobble([[HX - b * 0.8, H - 10], [HX + b * 0.8, H - 14]], r, 0.4)} w={0.9} />);
      parts.push(<Shade key="f" d={folds} o={0.35} />);
      break;
    }
    case "vestment":
    case "leaf":
    case "robe":
    default: {
      parts.push(<Ink key="col" d={collarV + " " + wobble([[HX - neckW - 7, nb + 2], [HX - 3, nb + 30], [HX - 2, H]], r, 0.4) + " " + wobble([[HX + neckW + 7, nb + 2], [HX + 3, nb + 30], [HX + 2, H]], r, 0.4)} w={0.9} />);
      parts.push(<Shade key="f" d={folds} o={0.4} />);
      if (f.gear === "vestment") parts.push(<Ink key="sym" d={wobble([[HX - neckW, nb + 2], [HX, nb + 18], [HX + neckW, nb + 2]], r, 0.2) + " " + ellipse(HX, nb + 22, 4, 4, r) + " " + Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return wobble([[HX + Math.cos(a) * 5, nb + 22 + Math.sin(a) * 5], [HX + Math.cos(a) * 8, nb + 22 + Math.sin(a) * 8]], r, 0.1); }).join(" ")} w={0.7} />);
      parts.push(<Fill key="rf" d={poly([[HX + b * 0.55, nb + 12], [HX + b, nb + 18], [HX + b + 5, H], [HX + b * 0.5, H]])} o={0.3} />);
    }
  }
  return <>{parts}</>;
}

function HairBack({ f, r, rx, ry, hy }: { f: PortraitFeatures; r: Rng; rx: number; ry: number; hy: number }) {
  if (f.hood || f.hairLength === "none") return null;
  const parts: string[] = [];
  if (f.hairLength === "long" || f.hairLength === "medium") {
    const end = f.hairLength === "long" ? 122 : hy + ry * 0.75;
    for (const dir of [-1, 1] as const) {
      const outer: Pt[] = [[HX + dir * (rx + 2), hy - ry * 0.4], [HX + dir * (rx + 5), hy + ry * 0.3], [HX + dir * (rx + 6), end]];
      parts.push(wobble(outer, r, 0.5));
      for (let i = 0; i < 4; i++) parts.push(wobble([[HX + dir * (rx + 1 + i), hy - ry * 0.2 + i * 3], [HX + dir * (rx + 2 + i * 1.5), end - 4 - r() * 8]], r, 0.4));
    }
  }
  if (f.hairStyle === "ponytail") parts.push(wobble([[HX - rx * 0.6, hy - ry * 0.9], [HX - rx - 12, hy - ry * 0.2], [HX - rx - 10, hy + ry * 1.2]], r, 0.5), wobble([[HX - rx * 0.4, hy - ry * 0.9], [HX - rx - 6, hy], [HX - rx - 6, hy + ry * 1.25]], r, 0.5));
  if (!parts.length) return null;
  return <Ink d={parts.join(" ")} w={0.8} o={0.8} />;
}

function HairFront({ f, r, rx, ry, hy, fine }: { f: PortraitFeatures; r: Rng; rx: number; ry: number; hy: number; fine?: boolean }) {
  if (f.hood) return <Shade d={Array.from({ length: 5 }, (_, i) => wobble([[HX - 10 + i * 5, hy - ry * 0.75], [HX - 12 + i * 5 + r() * 2, hy - ry * 0.45]], r, 0.3)).join(" ")} o={0.6} w={0.7} />;
  if (f.hairLength === "none") return <Shade d={ellipse(HX - rx * 0.35, hy - ry * 0.72, 4, 2, r, { from: Math.PI, to: Math.PI * 1.8 })} o={0.5} />;
  const top = ellipse(HX, hy - 1, rx + 2.5, ry + 3, r, { from: Math.PI * 1.02, to: Math.PI * 1.98, amp: 0.5 });
  const fringeY = hy - ry * 0.42;
  // Saç çizgisi. Özenli çizimde yandan ayrılmış, alnı açık bırakan dalgalı çizgi; sade çizimde kâkül.
  const side = f.seed % 2 ? 1 : -1;
  const partX = HX - side * rx * 0.32;
  const hl: Pt[] = fine
    ? [[HX - rx - 0.5, hy - 2], [HX - rx * 0.86, hy - ry * 0.3], [HX - side * rx * 0.55, hy - ry * 0.55], [partX, hy - ry * 0.66], [HX + side * rx * 0.15, hy - ry * 0.5], [HX + side * rx * 0.7, hy - ry * 0.38], [HX + rx * 0.9, hy - ry * 0.2], [HX + rx + 0.5, hy - 2]]
    : [[HX - rx - 0.5, hy - 2], [HX - rx * 0.6, fringeY], [HX - rx * 0.1, fringeY - 3], [HX + rx * 0.5, fringeY + 1], [HX + rx + 0.5, hy - 2]];
  const hairline = wobble(hl, r, fine ? 0.3 : 0.5);
  const n = fine ? 26 : 9;
  const strands = Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    if (fine) {
      // ayrımdan iki yana taranan teller: saç çizgisi üzerindeki bir noktaya kavisle iner
      const k = Math.min(hl.length - 2, Math.floor(t * (hl.length - 1)));
      const u = t * (hl.length - 1) - k;
      const ex = hl[k][0] + (hl[k + 1][0] - hl[k][0]) * u;
      const ey = hl[k][1] + (hl[k + 1][1] - hl[k][1]) * u;
      const sx = partX + (ex - partX) * 0.12;
      const sy = hy - ry - 2.5;
      const bulge = (ex - partX) * 0.35;
      return wobble([[sx, sy], [sx + (ex - sx) * 0.5 + bulge * 0.4, sy + (ey - sy) * 0.45 - 2], [ex + (r() - 0.5) * 1.2, ey - 0.5 - r() * 1.5]], r, 0.15);
    }
    const x0 = HX - rx + t * rx * 2;
    return wobble([[HX + (x0 - HX) * 0.3, hy - ry - 2], [x0 + (r() - 0.5) * 3, fringeY + (r() - 0.3) * 3]], r, 0.4);
  }).join(" ") + (fine ? " " + wobble([[partX, hy - ry - 3], [partX + side * 0.5, hy - ry * 0.66]], r, 0.1) : "");
  const cap = poly([...Array.from({ length: 13 }, (_, i) => { const a = Math.PI + (i / 12) * Math.PI; return [HX + Math.cos(a) * (rx + 2.5), hy - 1 + Math.sin(a) * (ry + 3)] as Pt; }), ...hl.slice().reverse()]);
  const dark = f.hairColor === "#2a2420" || f.hairColor === "#6b4a2e";
  const long = f.hairLength === "long" ? 122 : f.hairLength === "medium" ? hy + ry * 0.75 : hy;
  const strip = (d: 1 | -1): Pt[] => [[HX + d * (rx - 1), hy - ry * 0.4], [HX + d * (rx + 3), hy - ry * 0.4], [HX + d * (rx + 6), hy + ry * 0.3], [HX + d * (rx + 6.5), long], [HX + d * (rx + 1), long - 6], [HX + d * (rx - 1), hy + ry * 0.2]];
  const sides = long > hy ? " " + poly(strip(-1)) + " " + poly(strip(1)) : "";
  const clipId = "hc" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const extra: string[] = [];
  if (f.hairStyle === "curly") for (let i = 0; i < 12; i++) { const a = Math.PI + (i / 11) * Math.PI; extra.push(ellipse(HX + Math.cos(a) * (rx + 2), hy - 1 + Math.sin(a) * (ry + 2.5), 2.6, 2.2, r, { amp: 0.2 })); }
  if (f.hairStyle === "messy") for (let i = 0; i < 9; i++) { const a = Math.PI * 1.08 + (i / 8) * Math.PI * 0.84; const x = HX + Math.cos(a) * (rx + 2); const y = hy - 1 + Math.sin(a) * (ry + 3); const l = 2.5 + r() * 2.5; const b = a + 0.5 + r() * 0.5; extra.push(wobble([[x - Math.cos(a) * 1.5, y - Math.sin(a) * 1.5], [x + Math.cos(b) * l, y + Math.sin(b) * l], [x + Math.cos(a + 1.2) * 2.5, y + Math.sin(a + 1.2) * 2.5]], r, 0.15)); }
  if (f.hairStyle === "bun") extra.push(ellipse(HX, hy - ry - 6, 7, 6, r) + " " + ellipse(HX, hy - ry - 6, 3.5, 3, r, { from: 0, to: Math.PI * 1.6 }));
  if (f.hairStyle === "braid") for (let i = 0; i < 9; i++) { const y = hy + 6 + i * 6.5; const x = HX + rx + 4 + i * 0.5; extra.push(ellipse(x, y, 3.2, 3.6, r, { amp: 0.2 })); }
  return (
    <>
      {f.hairColor ? (
        <>
          <defs><clipPath id={clipId}><path d={cap + sides} /></clipPath></defs>
          <g clipPath={`url(#${clipId})`}><Wash cx={HX} cy={hy - ry * 0.3} r={rx + 10} color={f.hairColor} o={0.5} /><Wash cx={HX} cy={(hy + long) / 2} r={rx + 10} color={f.hairColor} o={0.3} /></g>
        </>
      ) : null}
      {dark ? <Fill d={cap} dense o={f.hairColor === "#2a2420" ? 0.7 : 0.45} /> : null}
      <Ink d={top + " " + hairline} w={1} />
      <Shade d={strands} o={0.55} w={0.55} />
      {extra.length ? <Ink d={extra.join(" ")} w={0.8} o={0.85} /> : null}
    </>
  );
}

function Face({ f, r, rx, ry, hy, fine }: { f: PortraitFeatures; r: Rng; rx: number; ry: number; hy: number; fine?: boolean }) {
  const ey = hy + (f.species === "dragonborn" ? -4 : 1);
  const ex = 7 * f.eyeGap;
  const out: React.ReactNode[] = [];
  const jaw: Pt[] = f.species === "dragonborn"
    ? [[HX - rx, hy - 4], [HX - rx * 1.02, hy + ry * 0.3], [HX - rx * 0.85, hy + ry * 0.8], [HX - rx * 0.4, hy + ry * 1.02], [HX, hy + ry * 1.05]]
    : [[HX - rx, hy - 3], [HX - rx * 0.97, hy + ry * 0.4], [HX - rx * 0.6 * (f.species === "goliath" || f.species === "orc" ? 1.25 : 1), hy + ry * 0.86], [HX, hy + ry]];
  const faceShape = poly([...Array.from({ length: 13 }, (_, i) => { const a = Math.PI + (i / 12) * Math.PI; return [HX + Math.cos(a) * rx, hy - 3 + Math.sin(a) * ry] as Pt; }), ...mirror(jaw).reverse().slice(0, -1), ...jaw.slice().reverse()]);
  out.push(<Mask key="mask" d={faceShape} />);
  if (f.skinColor) out.push(<Wash key="skin" cx={HX} cy={hy + 3} r={rx * 1.05} color={f.skinColor} o={0.28} />);
  out.push(<Ink key="head" d={ellipse(HX, hy - 3, rx, ry, r, { from: Math.PI * 0.98, to: Math.PI * 2.02, amp: 0.4 }) + " " + wobble(jaw, r, 0.4) + " " + wobble(mirror(jaw), r, 0.4)} w={1.1} />);

  // kulaklar
  const ear = (dir: 1 | -1) => {
    const x = HX + dir * rx;
    if (f.species === "elf") return wobble([[x, hy - 3], [x + dir * 12, hy - 15], [x + dir * 4, hy + 2], [x, hy + 6]], r, 0.3);
    if (f.species === "orc" || f.species === "gnome") return wobble([[x, hy - 3], [x + dir * 7, hy - 9], [x + dir * 4, hy + 4], [x, hy + 7]], r, 0.3);
    if (f.species === "dragonborn") return [0, 1, 2].map((i) => { const y = hy - 4 + i * 7; return wobble([[x - dir * 0.5, y], [x + dir * (7 - i), y + 2], [x - dir * 0.5, y + 5]], r, 0.15); }).join(" ");
    return ellipse(x + dir * 1.5, hy + 2, 3, 5.5, r, dir === 1 ? { from: -Math.PI / 2, to: Math.PI / 2 } : { from: Math.PI / 2, to: Math.PI * 1.5 });
  };
  if (!f.hood) out.push(<Ink key="ears" d={ear(-1) + " " + ear(1)} w={0.9} />);

  // gözler
  if (fine) out.push(<FineEyes key="fe" f={f} r={r} ex={ex} ey={ey} />);
  const eyes: string[] = [];
  for (const dir of [-1, 1] as const) {
    const x = HX + dir * ex;
    if (f.eyepatch && dir === 1) continue;
    eyes.push(wobble([[x - 4, ey], [x, ey - 2.4], [x + 4, ey]], r, 0.15), wobble([[x - 4, ey], [x, ey + 1.8], [x + 4, ey]], r, 0.15));
    const tilt = f.brow * 0.8 * dir;
    const by = ey - 6 - (f.species === "orc" || f.species === "goliath" || f.species === "dwarf" ? -1 : 0);
    eyes.push(wobble([[x - 4.5, by + tilt], [x, by - 1.2], [x + 4.5, by - tilt]], r, 0.2));
  }
  if (!fine) out.push(<Ink key="eyes" d={eyes.join(" ")} w={f.species === "orc" || f.species === "dwarf" || f.species === "goliath" ? 1.2 : 0.9} />);
  if (!fine) for (const dir of [-1, 1] as const) {
    if (f.eyepatch && dir === 1) continue;
    const x = HX + dir * ex;
    if (f.species === "dragonborn" || f.species === "tiefling") out.push(<path key={`i${dir}`} d={`M${x} ${ey - 1.8} L${x} ${ey + 1.4}`} stroke="#2b241c" strokeWidth={1.4} strokeLinecap="round" />);
    else out.push(<circle key={`i${dir}`} cx={x} cy={ey - 0.2} r={1.35} fill="#2b241c" />);
    if (f.eyeColor) out.push(<Wash key={`e${dir}`} cx={x} cy={ey} r={2.8} color={f.eyeColor} o={0.85} />);
  }

  // burun ve ağız
  if (f.species === "dragonborn") {
    out.push(<Fill key="ridge" d={poly([[HX - 3, hy - ry * 0.9], [HX + 3, hy - ry * 0.9], [HX + 2, ey + 2], [HX - 2, ey + 2]])} o={0.35} />);
    out.push(<Ink key="snout" d={wobble([[HX - 4, ey + 2], [HX - rx * 0.6, hy + ry * 0.15], [HX - rx * 0.62, hy + ry * 0.55], [HX - rx * 0.3, hy + ry * 0.72], [HX, hy + ry * 0.75], [HX + rx * 0.3, hy + ry * 0.72], [HX + rx * 0.62, hy + ry * 0.55], [HX + rx * 0.6, hy + ry * 0.15], [HX + 4, ey + 2]], r, 0.3) + " " + wobble([[HX - rx * 0.7, hy + ry * 0.75], [HX, hy + ry * 0.9], [HX + rx * 0.7, hy + ry * 0.75]], r, 0.3)} w={0.9} />);
    out.push(<circle key="n1" cx={HX - 3} cy={hy + ry * 0.35} r={0.9} fill="#2b241c" />, <circle key="n2" cx={HX + 3} cy={hy + ry * 0.35} r={0.9} fill="#2b241c" />);
    out.push(<Shade key="scales" d={Array.from({ length: 16 }, () => { const x = HX - rx * 0.8 + r() * rx * 1.6; const y = hy - ry * 0.8 + r() * ry * 0.9; return ellipse(x, y, 2, 1.4, r, { from: 0, to: Math.PI, amp: 0.1 }); }).join(" ")} o={0.5} />);
  } else {
    const big = f.species === "gnome" || f.species === "dwarf";
    if (fine) out.push(<FineNoseMouth key="fn" f={f} r={r} ey={ey} hy={hy} big={big} />);
    else out.push(<Ink key="nose" d={wobble([[HX - 0.5, ey + 1], [HX - 2.5, hy + 10], [HX + 1.5, hy + 11]], r, 0.2) + (big ? " " + ellipse(HX - 0.5, hy + 9, 4, 3.2, r, { from: 0.2, to: Math.PI * 1.2 }) : "")} w={0.9} />);
    const my = hy + 15 + (big ? 1 : 0);
    if (!fine && f.beard !== "long" && f.beard !== "braided") out.push(<Ink key="mouth" d={wobble([[HX - 6, my], [HX, my + f.smile * 1.4], [HX + 6, my]], r, 0.2)} w={0.9} />);
    if (!fine && f.species === "orc") out.push(<Ink key="tusk" d={wobble([[HX - 5, my + 1], [HX - 4.5, my - 4], [HX - 3, my + 1]], r, 0.1) + " " + wobble([[HX + 3, my + 1], [HX + 4.5, my - 4], [HX + 5, my + 1]], r, 0.1)} w={0.8} />);
  }

  // gölge (ışık soldan)
  const shade: string[] = [];
  for (let i = 0; i < 14; i++) {
    const a = -0.9 + (i / 13) * 1.9;
    const x = HX + Math.cos(a) * rx * 0.92;
    const y = hy - 3 + Math.sin(a) * ry * 0.92;
    shade.push(wobble([[x - 4, y + 2], [x - 0.5, y - 1.5]], r, 0.15));
  }
  if (fine) {
    const top = hy - ry - 4;
    const h = ry * 2 + 8;
    out.push(
      <Clip key="fsh" d={faceShape}>
        <Shade d={hatch(HX + rx * 0.38, top, rx * 0.7, h, r, { gap: 1.7, angle: 62, amp: 0.25 })} o={0.32} w={0.4} />
        <Shade d={hatch(HX + rx * 0.68, top, rx * 0.4, h, r, { gap: 1.9, angle: -30, amp: 0.25 })} o={0.3} w={0.4} />
        <Shade d={hatch(HX - rx * 0.2, hy + ry * 0.62, rx * 1.3, ry * 0.5, r, { gap: 1.8, angle: 55, amp: 0.2 })} o={0.25} w={0.4} />
        <Shade d={hatch(HX - rx, hy - ry - 4, rx * 2, ry * 0.42, r, { gap: 1.8, angle: 50, amp: 0.2 })} o={0.18} w={0.4} />
      </Clip>,
    );
    if (f.species !== "dragonborn") out.push(<Shade key="cheek" d={wobble([[HX + ex + 1, ey + 7], [HX + rx * 0.72, ey + 9], [HX + rx * 0.8, ey + 4]], r, 0.15) + " " + wobble([[HX - 4, hy + ry * 0.83], [HX, hy + ry * 0.87], [HX + 4, hy + ry * 0.83]], r, 0.1)} o={0.45} w={0.5} />);
  } else out.push(<Shade key="fs" d={shade.join(" ")} o={0.45} />);

  // yaş, izler, aksesuarlar
  const extra: string[] = [];
  if (f.old) {
    extra.push(wobble([[HX - 8, hy - ry * 0.55], [HX + 8, hy - ry * 0.57]], r, 0.3), wobble([[HX - 6, hy - ry * 0.47], [HX + 6, hy - ry * 0.48]], r, 0.3));
    for (const d of [-1, 1]) extra.push(wobble([[HX + d * (ex + 5), ey - 1], [HX + d * (ex + 8), ey - 2]], r, 0.1), wobble([[HX + d * (ex + 5), ey + 1], [HX + d * (ex + 8), ey + 2]], r, 0.1), wobble([[HX + d * 4, hy + 10], [HX + d * 7, hy + 16]], r, 0.2));
  }
  if (f.scar) extra.push(wobble([[HX - ex - 5, ey - 9], [HX - ex + 3, ey + 8]], r, 0.2) + " " + [0, 1, 2].map((i) => { const t = 0.25 + i * 0.25; const x = HX - ex - 5 + 8 * t; const y = ey - 9 + 17 * t; return wobble([[x - 1.8, y + 0.6], [x + 1.8, y - 0.6]], r, 0.05); }).join(" "));
  if (f.tattoo) {
    if (f.species === "goliath") extra.push(wobble([[HX + 4, hy - ry * 0.65], [HX + 9, hy - ry * 0.4], [HX + 4, hy - ry * 0.3]], r, 0.15), wobble([[HX + ex - 2, ey + 5], [HX + ex + 3, ey + 9], [HX + ex - 1, ey + 12], [HX + ex + 4, ey + 15]], r, 0.15));
    else extra.push(ellipse(HX + 10, hy + ry + 5, 3, 2.5, r, { from: 0, to: Math.PI * 1.7 }) + " " + ellipse(HX + 10, hy + ry + 5, 1.4, 1.1, r, { from: 0, to: Math.PI * 1.5 }));
  }
  if (f.glasses) extra.push(ellipse(HX - ex, ey, 5, 4.4, r, { amp: 0.15 }), ellipse(HX + ex, ey, 5, 4.4, r, { amp: 0.15 }), wobble([[HX - ex + 5, ey - 1], [HX + ex - 5, ey - 1]], r, 0.1), wobble([[HX - ex - 5, ey - 1], [HX - rx, ey - 2]], r, 0.1), wobble([[HX + ex + 5, ey - 1], [HX + rx, ey - 2]], r, 0.1));
  if (f.earring && !f.hood) extra.push(ellipse(HX - rx - 1, hy + 10, 1.6, 2.2, r, { amp: 0.05 }));
  if (extra.length) out.push(<Ink key="extra" d={extra.join(" ")} w={0.7} o={0.8} />);
  if (f.freckles) out.push(<g key="fr">{Array.from({ length: 12 }, (_, i) => { const d = i % 2 ? 1 : -1; return <circle key={i} cx={HX + d * (5 + r() * 7)} cy={ey + 4 + r() * 5} r={0.45} fill="#5a3f2a" opacity={0.7} />; })}</g>);
  if (f.eyepatch) {
    out.push(<Fill key="patch" d={`M${HX + ex - 5} ${ey - 1} Q${HX + ex} ${ey - 6} ${HX + ex + 5} ${ey - 1} Q${HX + ex} ${ey + 5} ${HX + ex - 5} ${ey - 1} Z`} dense o={0.95} />);
    out.push(<Ink key="strap" d={wobble([[HX - rx, hy - 8], [HX + ex - 4, ey - 3]], r, 0.2) + " " + wobble([[HX + ex + 4, ey - 2], [HX + rx, ey + 2]], r, 0.2)} w={0.8} />);
  }
  return <>{out}</>;
}

/** Özenli gözler: üst kapak, kırışık, iris + renk, gözbebeği, parlama, kirpik ve kıl kıl kaşlar. */
function FineEyes({ f, r, ex, ey }: { f: PortraitFeatures; r: Rng; ex: number; ey: number }) {
  const heavy = f.species === "orc" || f.species === "goliath" || f.species === "dwarf";
  const slit = f.species === "dragonborn" || f.species === "tiefling";
  const out: React.ReactNode[] = [];
  const lids: string[] = [];
  const soft: string[] = [];
  for (const dir of [-1, 1] as const) {
    const x = HX + dir * ex;
    const tilt = f.brow * 0.8 * dir;
    const by = ey - 6.2 + (heavy ? 1 : 0);
    // kaş: kıl kıl kısa darbeler
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const bx = x - 4.8 + t * 9.6;
      const yy = by + tilt * (1 - 2 * t) - Math.sin(t * Math.PI) * 1.3;
      soft.push(wobble([[bx - dir * 0.3, yy + 0.9], [bx + 1.3, yy - 0.5]], r, 0.05));
    }
    lids.push(wobble([[x - 4.6, by + tilt + 0.2], [x, by - 1.3 - Math.abs(tilt) * 0.2], [x + 4.6, by - tilt + 0.2]], r, 0.1));
    if (f.eyepatch && dir === 1) continue;
    // üst kapak (kalın), kapak kıvrımı, alt kapak (ince)
    lids.push(wobble([[x - 4.4, ey + 0.3], [x - 2, ey - 2.3], [x + 1.5, ey - 2.5], [x + 4.4, ey - 0.1]], r, 0.08));
    soft.push(wobble([[x - 3.6, ey - 2.4], [x, ey - 3.9], [x + 3.8, ey - 2.3]], r, 0.08));
    soft.push(wobble([[x - 3.6, ey + 0.9], [x, ey + 2], [x + 3.6, ey + 0.7]], r, 0.08));
    // dış köşede kirpik
    const cx0 = x + dir * 4.2;
    soft.push(wobble([[cx0, ey - 0.3], [cx0 + dir * 1.6, ey - 1.5]], r, 0.03), wobble([[cx0 - dir * 1.2, ey - 1.6], [cx0 - dir * 0.2, ey - 3]], r, 0.03));
    // iris
    if (f.eyeColor) out.push(<Wash key={`w${dir}`} cx={x} cy={ey - 0.3} r={2.2} color={f.eyeColor} o={0.95} />);
    out.push(<circle key={`ir${dir}`} cx={x} cy={ey - 0.3} r={2} fill="none" stroke="#2b241c" strokeWidth={0.5} strokeOpacity={0.8} />);
    if (slit) out.push(<path key={`p${dir}`} d={`M${x} ${ey - 2} L${x} ${ey + 1.4}`} stroke="#2b241c" strokeWidth={0.9} strokeLinecap="round" />);
    else out.push(<circle key={`p${dir}`} cx={x} cy={ey - 0.3} r={0.95} fill="#2b241c" />);
    out.push(<Highlight key={`h${dir}`} cx={x - 0.7} cy={ey - 1.1} r={0.45} />);
  }
  return (
    <>
      {out}
      <Ink d={lids.join(" ")} w={heavy ? 1.3 : 1.05} o={0.9} />
      <Shade d={soft.join(" ")} w={0.5} o={0.7} />
    </>
  );
}

/** Özenli burun (sırt gölgesi, uç, kanatlar) ve dudaklar. */
function FineNoseMouth({ f, r, ey, hy, big }: { f: PortraitFeatures; r: Rng; ey: number; hy: number; big: boolean }) {
  const ny = hy + (big ? 10 : 9.5);
  const w = big ? 4.2 : 3.2;
  const my = hy + 15 + (big ? 1 : 0);
  const covered = f.beard === "long" || f.beard === "braided";
  const ink: string[] = [
    // uç ve kanatlar
    wobble([[HX - w, ny - 0.5], [HX - w - 0.6, ny + 1.2], [HX - w + 1.4, ny + 1.8]], r, 0.05),
    wobble([[HX + w, ny - 0.5], [HX + w + 0.6, ny + 1.2], [HX + w - 1.4, ny + 1.8]], r, 0.05),
    wobble([[HX - 1.4, ny + 1.9], [HX, ny + 2.4], [HX + 1.4, ny + 1.9]], r, 0.05),
  ];
  const soft: string[] = [
    // burun sırtı (gölge tarafı) ve uç altı gölgesi
    wobble([[HX + 1.6, ey - 1], [HX + 2.2, ny - 3], [HX + w - 0.5, ny - 0.8]], r, 0.1),
    ...Array.from({ length: 4 }, (_, i) => wobble([[HX + 0.5 + i * 0.9, ny + 2.7], [HX + 1.5 + i * 0.9, ny + 1.5]], r, 0.03)),
  ];
  if (!covered) {
    const sm = f.smile * 1.2;
    ink.push(wobble([[HX - 6, my - sm * 0.4], [HX - 2.5, my + 0.2], [HX, my - 0.3], [HX + 2.5, my + 0.2], [HX + 6, my - sm * 0.4]], r, 0.08));
    soft.push(
      wobble([[HX - 4, my - 0.8], [HX - 1.5, my - 2], [HX, my - 1.4], [HX + 1.5, my - 2], [HX + 4, my - 0.8]], r, 0.06),
      wobble([[HX - 3, my + 2.6], [HX, my + 3.3], [HX + 3, my + 2.6]], r, 0.06),
      ...Array.from({ length: 4 }, (_, i) => wobble([[HX - 1.5 + i * 1.2, my + 4.6], [HX - 0.6 + i * 1.2, my + 3.6]], r, 0.03)),
    );
    if (f.species === "orc") ink.push(wobble([[HX - 5, my + 0.5], [HX - 4.6, my - 4.5], [HX - 3, my + 0.5]], r, 0.05), wobble([[HX + 3, my + 0.5], [HX + 4.6, my - 4.5], [HX + 5, my + 0.5]], r, 0.05));
  }
  return (
    <>
      <Ink d={ink.join(" ")} w={0.85} o={0.85} />
      <Shade d={soft.join(" ")} w={0.5} o={0.6} />
    </>
  );
}

function Beard({ f, r, rx, ry, hy }: { f: PortraitFeatures; r: Rng; rx: number; ry: number; hy: number }) {
  const parts: React.ReactNode[] = [];
  const my = hy + 15;
  if (f.beard === "stubble") {
    parts.push(<g key="st">{Array.from({ length: 40 }, (_, i) => { const a = 0.15 + (i / 39) * (Math.PI - 0.3); return <circle key={i} cx={HX + Math.cos(a) * rx * (0.62 + r() * 0.3)} cy={hy + 6 + Math.sin(a) * ry * (0.6 + r() * 0.35)} r={0.35} fill="#2b241c" opacity={0.6} />; })}</g>);
  } else if (f.beard !== "none") {
    const long = f.beard === "long" || f.beard === "braided";
    const tip = hy + ry + (long ? 28 : 6);
    const side: Pt[] = [[HX - rx * 0.98, hy + 3], [HX - rx * 0.95, hy + ry * 0.6], [HX - rx * (long ? 0.8 : 0.6), hy + ry * 0.95 + (long ? 10 : 2)], [HX, tip]];
    const shape = poly([...side, ...mirror(side).reverse(), [HX + 6, my - 3], [HX, my - 4], [HX - 6, my - 3]]);
    parts.push(<Mask key="bm" d={shape} />);
    if (f.hairColor) parts.push(<Wash key="bw" cx={HX} cy={hy + ry * 0.9} r={rx} color={f.hairColor} o={0.35} />);
    if (f.hairColor === "#2a2420") parts.push(<Fill key="bf" d={shape} o={0.45} />);
    parts.push(<Ink key="bo" d={wobble(side, r, 0.5) + " " + wobble(mirror(side), r, 0.5)} w={1} />);
    parts.push(<Shade key="bs" d={Array.from({ length: long ? 14 : 9 }, (_, i) => { const t = (i + 0.5) / (long ? 14 : 9); const x = HX - rx * 0.8 + t * rx * 1.6; return wobble([[x, hy + 10 + r() * 6], [HX + (x - HX) * 0.4 + (r() - 0.5) * 3, tip - 3 - r() * 6]], r, 0.4); }).join(" ")} o={0.6} w={0.55} />);
    parts.push(<Ink key="mouth" d={wobble([[HX - 5, my + 1], [HX, my + 2], [HX + 5, my + 1]], r, 0.2)} w={0.8} />);
    if (f.beard === "braided") parts.push(<Ink key="br" d={[0, 1, 2, 3].map((i) => ellipse(HX, tip + 3 + i * 5, 2.8, 3, r, { amp: 0.1 })).join(" ") + " " + wobble([[HX - 3, tip + 22], [HX + 3, tip + 22]], r, 0.1)} w={0.8} />);
    parts.push(<Ink key="mu" d={wobble([[HX - 9, my - 1], [HX - 4, my - 4], [HX, my - 3]], r, 0.2) + " " + wobble([[HX, my - 3], [HX + 4, my - 4], [HX + 9, my - 1]], r, 0.2)} w={0.9} />);
  }
  if (f.mustache && f.beard === "none") parts.push(<Ink key="mu2" d={wobble([[HX - 9, my], [HX - 4, my - 4], [HX, my - 3]], r, 0.2) + " " + wobble([[HX, my - 3], [HX + 4, my - 4], [HX + 9, my]], r, 0.2)} w={1} />);
  return <>{parts}</>;
}

function HeadTop({ f, r, rx, ry, hy }: { f: PortraitFeatures; r: Rng; rx: number; ry: number; hy: number }) {
  const parts: React.ReactNode[] = [];
  if (f.horns) {
    if (f.species === "dragonborn") {
      parts.push(<Ink key="h" d={wobble([[HX - 6, hy - ry * 0.95], [HX - 13, hy - ry - 10], [HX - 20, hy - ry - 14]], r, 0.3) + " " + wobble([[HX - 9, hy - ry * 0.85], [HX - 20, hy - ry - 14]], r, 0.3) + " " + wobble([[HX + 6, hy - ry * 0.95], [HX + 13, hy - ry - 10], [HX + 20, hy - ry - 14]], r, 0.3) + " " + wobble([[HX + 9, hy - ry * 0.85], [HX + 20, hy - ry - 14]], r, 0.3)} w={1} />);
    } else {
      for (const d of [-1, 1] as const) {
        const outer: Pt[] = [[HX + d * 5, hy - ry * 0.82], [HX + d * 9, hy - ry - 8], [HX + d * 18, hy - ry - 12], [HX + d * 24, hy - ry - 6]];
        const inner: Pt[] = [[HX + d * 10, hy - ry * 0.72], [HX + d * 13, hy - ry - 3], [HX + d * 19, hy - ry - 7], [HX + d * 24, hy - ry - 6]];
        parts.push(<Mask key={`hm${d}`} d={poly([...outer, ...inner.slice().reverse()])} />);
        parts.push(<Fill key={`hf${d}`} d={poly([...outer, ...inner.slice().reverse()])} o={0.45} />);
        parts.push(<Ink key={`h${d}`} d={wobble(outer, r, 0.3) + " " + wobble(inner, r, 0.3) + " " + [0.3, 0.5, 0.7].map((t) => { const i = Math.floor(t * 3); return wobble([outer[i], inner[i]], r, 0.1); }).join(" ")} w={0.9} />);
      }
    }
  }
  if (f.gear === "leaf" && !f.hood) {
    const leaves = Array.from({ length: 7 }, (_, i) => {
      const a = Math.PI * 1.15 + (i / 6) * Math.PI * 0.7;
      const x = HX + Math.cos(a) * (rx + 1);
      const y = hy - 3 + Math.sin(a) * (ry * 0.75);
      return ellipse(x, y, 3.2, 1.6, r, { amp: 0.1 }) + " " + wobble([[x - 3, y], [x + 3, y]], r, 0.05);
    }).join(" ");
    parts.push(<Ink key="leaf" d={leaves} w={0.7} />);
    parts.push(<Wash key="lw" cx={HX} cy={hy - ry * 0.75} r={rx} color="#6f8a4a" o={0.3} />);
  }
  return <>{parts}</>;
}

function Hood({ f, r, rx, ry, hy }: { f: PortraitFeatures; r: Rng; rx: number; ry: number; hy: number }) {
  if (!f.hood) return null;
  const outer: Pt[] = [[HX - rx - 16, hy + ry + 22], [HX - rx - 9, hy - 2], [HX - rx * 0.6, hy - ry - 9], [HX, hy - ry - 12], [HX + rx * 0.6, hy - ry - 9], [HX + rx + 9, hy - 2], [HX + rx + 16, hy + ry + 22]];
  const inner: Pt[] = [[HX - rx - 4, hy + ry + 14], [HX - rx - 2, hy - 2], [HX - rx * 0.5, hy - ry - 3], [HX, hy - ry - 5], [HX + rx * 0.5, hy - ry - 3], [HX + rx + 2, hy - 2], [HX + rx + 4, hy + ry + 14]];
  const shape = poly([...outer, ...inner.slice().reverse()]);
  return (
    <>
      <Mask d={shape} />
      <Fill d={shape} o={0.4} />
      <Ink d={wobble(outer, r, 0.5) + " " + wobble(inner, r, 0.5)} w={1.1} />
    </>
  );
}

export function CharacterDrawing({ features, detail = false }: { features: PortraitFeatures; detail?: boolean }) {
  const f = features;
  const { rx, ry, hy } = headSize(f);
  const r = rng(f.seed);
  // arka plan: hafif tonlu oval ve köşe taraması
  return (
    <>
      <Erase d={`M${HX - 50} 75 a50 62 0 1 0 100 0 a50 62 0 1 0 -100 0`} o={0.5} />
      <Shade d={Array.from({ length: 16 }, (_, i) => wobble([[0, 10 + i * 9], [14 - (i % 3) * 3, 2 + i * 9]], r, 0.3)).join(" ")} o={0.2} />
      <HairBack f={f} r={r} rx={rx} ry={ry} hy={hy} />
      <Body f={f} r={r} hy={hy} ry={ry} />
      <Hood f={f} r={r} rx={rx} ry={ry} hy={hy} />
      <Face f={f} r={r} rx={rx} ry={ry} hy={hy} fine={detail} />
      <HairFront f={f} r={r} rx={rx} ry={ry} hy={hy} fine={detail} />
      <Beard f={f} r={r} rx={rx} ry={ry} hy={hy} />
      <HeadTop f={f} r={r} rx={rx} ry={ry} hy={hy} />
    </>
  );
}

/** Karakter portresi. size yalnızca CSS sınıfıyla verilir (ör. "w-24"). */
export function CharacterSketch({ character, className, title, detail = false }: { character: PortraitInput; className?: string; title?: string; /** Profil ve oyun içi büyük portre için daha özenli çizim */ detail?: boolean }) {
  const f = useMemo(() => portraitFeatures(character), [character]);
  return (
    <SketchSvg width={W} height={H} label={title ?? `${character.name} — karakter eskizi`} className={className} view={detail ? ZOOM : undefined}>
      <CharacterDrawing features={f} detail={detail} />
    </SketchSvg>
  );
}
