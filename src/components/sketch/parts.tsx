"use client";
// Sahne ve canavar eskizlerinin ortak parçaları.
import { figure, figureOutline, figureShade, wobble, type Pose, type Pt, type Rng } from "@/lib/sketch";
import { Ink, Mask, Shade } from "./SketchFrame";

export const LAMP = "#d98a2b";
export const DAWN = "#e0a25a";
export const ROT = "#6f8a4a";
export const MOON = "#8fa6c0";
export const BLOOD = "#9b3a2e";

/** Kapalı çokgen yolu (dolgu/örtü için, titremesiz). */
export function poly(pts: readonly Pt[]): string {
  return "M" + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L") + " Z";
}

export function circle(cx: number, cy: number, rad: number): string {
  return `M${cx - rad} ${cy} a${rad} ${rad} 0 1 0 ${rad * 2} 0 a${rad} ${rad} 0 1 0 ${-rad * 2} 0`;
}

/** Pelerinli insan: arkası kâğıtla örtülür, gölgeli yarısı taranır. */
export function Person({ x, feet, s, r, pose = "stand", hood = false, o = 0.9 }: { x: number; feet: number; s: number; r: Rng; pose?: Pose; hood?: boolean; o?: number }) {
  return (
    <>
      <Mask d={poly(figureOutline(x, feet, s, pose))} />
      <Shade d={figureShade(x, feet, s, r, pose)} o={0.5} w={0.5} />
      <Ink d={figure(x, feet, s, r, pose, hood)} w={0.95} o={o} />
    </>
  );
}

/** Uçan kuş/karga işaretleri. */
export function birds(r: Rng, n: number, x: number, y: number, w: number, h: number, size = 3): string {
  return Array.from({ length: n }, () => {
    const bx = x + r() * w;
    const by = y + r() * h;
    const s = size + r() * size * 0.6;
    return wobble([[bx - s, by - s / 2], [bx, by], [bx + s, by - s / 2]], r, 0.15);
  }).join(" ");
}

/** Un çuvalı gibi yumuşak torba (taban y = base). */
export function sack(x: number, base: number, w: number, h: number, r: Rng): { d: string; shape: string } {
  const pts: Pt[] = [[x - w / 2, base], [x - w / 2 - 2, base - h * 0.5], [x - w / 3, base - h], [x - w / 8, base - h - 3], [x + w / 8, base - h - 3], [x + w / 3, base - h], [x + w / 2 + 2, base - h * 0.5], [x + w / 2, base]];
  return { d: wobble([...pts, pts[0]], r, 0.4) + " " + wobble([[x - w / 8, base - h - 1], [x + w / 8, base - h - 1]], r, 0.1), shape: poly(pts) };
}
