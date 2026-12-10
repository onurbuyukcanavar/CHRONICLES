"use client";
// Bestiyer kartları için canavar eskizleri (120×100). SRD canavarlarına özel çizim; kendi canavarlarında
// türünden (ölümsüz, canavar, insansı, goblinoid…) yola çıkan genel bir çizim seçilir.
import { useMemo, type ReactNode } from "react";
import { ellipse, rng, seedOf, strokes, wobble, type Pt, type Rng } from "@/lib/sketch";
import { Fill, Ink, Mask, Shade, SketchSvg, Wash } from "./SketchFrame";
import { ROT, poly } from "./parts";
import { wolf } from "./scenes";

const W = 120;
const H = 100;
const GROUND = 92;

export type MonsterSketchKind = "wolf" | "skeleton" | "zombie" | "goblin" | "bandit" | "shadow";

/** Canavar anahtarı ve türünden çizim seçer. */
export function monsterSketchKind(key: string, type = ""): MonsterSketchKind {
  const k = key.toLocaleLowerCase("tr");
  const t = type.toLocaleLowerCase("tr");
  if (k === "wolf" || /kurt|wolf/.test(k)) return "wolf";
  if (k === "skeleton" || /iskelet|skeleton/.test(k)) return "skeleton";
  if (k === "zombie" || /zombi|zombie|gul|ghoul/.test(k)) return "zombie";
  if (/goblin|hobgoblin|kobold/.test(k) || /goblin/.test(t)) return "goblin";
  if (k === "bandit" || /haydut|bandit|eşkıya|paralı/.test(k)) return "bandit";
  if (/ölümsüz|undead/.test(t)) return "skeleton";
  if (/canavar|beast|hayvan/.test(t)) return "wolf";
  if (/insansı|humanoid/.test(t)) return "bandit";
  return "shadow";
}

function ground(r: Rng) {
  return (
    <>
      <Ink d={wobble([[4, GROUND], [60, GROUND + 1], [116, GROUND - 1]], r, 0.5)} w={0.8} o={0.55} />
      <Shade d={Array.from({ length: 16 }, () => { const x = 6 + r() * 108; return wobble([[x, GROUND + 1], [x + (r() - 0.5) * 2, GROUND - 2 - r() * 3]], r, 0.1); }).join(" ")} o={0.4} />
      <Fill d={`M30 ${GROUND} a30 3.5 0 1 0 60 0 a30 3.5 0 1 0 -60 0`} o={0.25} />
    </>
  );
}

function Wolf({ r }: { r: Rng }) {
  const w = wolf(62, GROUND, 1.05, 1, r);
  return (
    <>
      {ground(r)}
      <Ink d={w.body} w={1.1} />
      <Shade d={w.fur} o={0.6} w={0.55} />
      <Ink d={w.teeth} w={0.5} />
      <circle cx={w.eye[0]} cy={w.eye[1]} r={1.3} fill="#2b241c" />
      <Wash cx={w.eye[0]} cy={w.eye[1]} r={3} color="#b8a23a" o={0.8} />
    </>
  );
}

function Skeleton({ r }: { r: Rng }) {
  const x = 60;
  const ribs = [0, 1, 2, 3].map((i) => ellipse(x, 42 + i * 5, 9 - i, 2.6, r, { from: 0.15, to: Math.PI - 0.15, amp: 0.1 }) + " " + ellipse(x, 42 + i * 5, 9 - i, 2.6, r, { from: Math.PI + 0.3, to: Math.PI * 2 - 0.3, amp: 0.1 })).join(" ");
  const bone = (a: Pt, b: Pt) => wobble([a, b], r, 0.2) + " " + ellipse(b[0], b[1], 1.4, 1.4, r, { amp: 0.05 });
  return (
    <>
      {ground(r)}
      {/* kalkan */}
      <Mask d={`M24 40 L44 40 L44 58 Q34 70 24 58 Z`} />
      <Ink d={wobble([[24, 40], [44, 40], [44, 58], [34, 68], [24, 58], [24, 40]], r, 0.3) + " " + wobble([[34, 42], [34, 64]], r, 0.2)} w={1} />
      <Fill d={poly([[34, 41], [43, 41], [43, 58], [34, 66]])} o={0.4} />
      {/* kafatası */}
      <Mask d={`M${x - 8} 24 a8 9 0 1 0 16 0 a8 9 0 1 0 -16 0`} />
      <Ink d={ellipse(x, 23, 8, 9, r) + " " + wobble([[x - 5, 31], [x - 4, 35], [x + 4, 35], [x + 5, 31]], r, 0.2) + " " + [-2.5, 0, 2.5].map((d) => wobble([[x + d, 32], [x + d, 35]], r, 0.05)).join(" ")} w={1} />
      <Fill d={`M${x - 5.5} 22 a2.6 3 0 1 0 5.2 0 a2.6 3 0 1 0 -5.2 0 M${x + 0.3} 22 a2.6 3 0 1 0 5.2 0 a2.6 3 0 1 0 -5.2 0`} dense o={1} />
      <Ink d={wobble([[x, 25], [x - 1, 28], [x + 1, 28]], r, 0.05)} w={0.6} />
      {/* omurga, kaburgalar, leğen */}
      <Ink d={wobble([[x, 35], [x, 66]], r, 0.3) + " " + ribs + " " + wobble([[x - 8, 66], [x, 62], [x + 8, 66], [x + 6, 70], [x - 6, 70], [x - 8, 66]], r, 0.2)} w={0.85} />
      {/* kollar: kalkan ve kılıç */}
      <Ink d={bone([x - 7, 38], [x - 14, 50]) + " " + bone([x - 14, 50], [x - 22, 50]) + " " + bone([x + 7, 38], [x + 14, 50]) + " " + bone([x + 14, 50], [x + 20, 44])} w={0.9} />
      <Ink d={strokes([[x + 20, 46], [x + 34, 12]], r, 2, 0.15) + " " + wobble([[x + 16, 42], [x + 24, 46]], r, 0.1)} w={1.1} />
      {/* bacaklar */}
      <Ink d={bone([x - 5, 70], [x - 8, 81]) + " " + bone([x - 8, 81], [x - 9, GROUND - 1]) + " " + bone([x + 5, 70], [x + 8, 81]) + " " + bone([x + 8, 81], [x + 10, GROUND - 1]) + " " + wobble([[x - 13, GROUND], [x - 7, GROUND]], r, 0.1) + " " + wobble([[x + 8, GROUND], [x + 14, GROUND]], r, 0.1)} w={0.9} />
      <Wash cx={x - 2} cy={22} r={4} color="#6fa0b8" o={0.5} />
    </>
  );
}

function Zombie({ r }: { r: Rng }) {
  const x = 58;
  const body: Pt[] = [[x - 10, 38], [x - 13, 66], [x - 8, 70], [x - 12, 76], [x - 4, 74], [x + 2, 78], [x + 6, 72], [x + 12, 75], [x + 10, 64], [x + 12, 38]];
  return (
    <>
      {ground(r)}
      <Wash cx={x + 6} cy={52} r={26} color={ROT} o={0.4} />
      {/* yırtık giysi */}
      <Mask d={poly(body)} />
      <Ink d={wobble([...body, body[0]], r, 0.5)} w={1} />
      <Fill d={poly([[x + 2, 40], [x + 12, 38], [x + 10, 64], [x + 12, 75], [x + 6, 72], [x + 2, 76]])} o={0.45} />
      <Shade d={Array.from({ length: 5 }, (_, i) => wobble([[x - 8 + i * 4, 44], [x - 9 + i * 4, 66]], r, 0.4)).join(" ")} o={0.5} />
      {/* öne uzanan kollar */}
      <Ink d={wobble([[x + 10, 42], [x + 28, 44], [x + 44, 42]], r, 0.4) + " " + wobble([[x + 11, 48], [x + 28, 50], [x + 42, 50]], r, 0.4) + " " + wobble([[x + 44, 42], [x + 48, 41], [x + 46, 44], [x + 49, 45], [x + 44, 46]], r, 0.15) + " " + wobble([[x + 42, 50], [x + 47, 50], [x + 43, 53]], r, 0.15)} w={0.95} />
      {/* baş: yana düşmüş */}
      <Mask d={`M${x - 6} 30 a8 9 0 1 0 16 0 a8 9 0 1 0 -16 0`} />
      <Ink d={ellipse(x + 2, 29, 8, 9, r, { amp: 0.3 }) + " " + wobble([[x - 3, 25], [x + 1, 26.5]], r, 0.05) + " " + wobble([[x + 3, 24.5], [x + 7, 24]], r, 0.05) + " " + wobble([[x - 3, 22], [x - 5, 18]], r, 0.1) + " " + wobble([[x + 1, 21], [x + 1, 16]], r, 0.1) + " " + wobble([[x + 6, 22], [x + 8, 17]], r, 0.1)} w={0.95} />
      <circle cx={x - 1} cy={28} r={1.3} fill="#2b241c" />
      <circle cx={x + 5} cy={27} r={1} fill="#2b241c" />
      <Fill d={`M${x - 1} 34 a3.2 2.4 0 1 0 6.4 0 a3.2 2.4 0 1 0 -6.4 0`} dense o={1} />
      {/* sürünen bacaklar */}
      <Ink d={wobble([[x - 4, 74], [x - 8, 84], [x - 6, GROUND - 1], [x - 12, GROUND]], r, 0.3) + " " + wobble([[x + 4, 74], [x + 8, 84], [x + 14, GROUND]], r, 0.3)} w={0.95} />
    </>
  );
}

function Goblin({ r }: { r: Rng }) {
  const x = 58;
  return (
    <>
      {ground(r)}
      {/* gövde ve yırtık deri yelek */}
      <Mask d={poly([[x - 10, 44], [x + 10, 44], [x + 13, 70], [x - 13, 70]])} />
      <Ink d={wobble([[x - 10, 44], [x - 13, 70], [x - 6, 68], [x, 72], [x + 6, 68], [x + 13, 70], [x + 10, 44]], r, 0.4)} w={1} />
      <Fill d={poly([[x + 1, 46], [x + 10, 45], [x + 12, 69], [x + 2, 70]])} o={0.45} />
      <Ink d={wobble([[x - 9, 58], [x + 10, 58]], r, 0.2)} w={0.8} />
      {/* bacaklar */}
      <Ink d={wobble([[x - 6, 70], [x - 8, 82], [x - 7, GROUND]], r, 0.3) + " " + wobble([[x + 6, 70], [x + 9, 82], [x + 10, GROUND]], r, 0.3) + " " + wobble([[x - 12, GROUND], [x - 5, GROUND]], r, 0.1) + " " + wobble([[x + 8, GROUND], [x + 15, GROUND]], r, 0.1)} w={0.95} />
      {/* baş: büyük sivri kulaklar, kanca burun, dişler */}
      <Mask d={`M${x - 10} 33 a10 11 0 1 0 20 0 a10 11 0 1 0 -20 0`} />
      <Ink d={ellipse(x, 33, 10, 11, r, { amp: 0.3 }) + " " + wobble([[x - 9, 30], [x - 26, 20], [x - 10, 36]], r, 0.2) + " " + wobble([[x + 9, 30], [x + 26, 20], [x + 10, 36]], r, 0.2) + " " + wobble([[x, 31], [x + 4, 37], [x, 38]], r, 0.1)} w={1} />
      <Ink d={wobble([[x - 6, 26], [x - 1, 28]], r, 0.05) + " " + wobble([[x + 6, 26], [x + 1, 28]], r, 0.05) + " " + wobble([[x - 5, 41], [x - 3, 39], [x - 1, 41], [x + 1, 39], [x + 3, 41], [x + 5, 40]], r, 0.05)} w={0.8} />
      <circle cx={x - 3.5} cy={30} r={1.2} fill="#2b241c" />
      <circle cx={x + 3.5} cy={30} r={1.2} fill="#2b241c" />
      <Wash cx={x} cy={33} r={12} color="#8aa070" o={0.35} />
      <Wash cx={x - 3.5} cy={30} r={2.2} color="#d0a020" o={0.7} />
      <Wash cx={x + 3.5} cy={30} r={2.2} color="#d0a020" o={0.7} />
      {/* pala ve küçük kalkan */}
      <Ink d={wobble([[x + 12, 52], [x + 20, 56]], r, 0.1) + " " + wobble([[x + 20, 58], [x + 30, 46], [x + 36, 30], [x + 32, 40], [x + 22, 54]], r, 0.2)} w={1} />
      <Mask d={`M${x - 26} 56 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0`} />
      <Ink d={ellipse(x - 18, 56, 8, 8, r) + " " + ellipse(x - 18, 56, 2, 2, r)} w={1} />
      <Fill d={`M${x - 18} 48 a8 8 0 0 1 0 16 Z`} o={0.4} />
    </>
  );
}

function Bandit({ r }: { r: Rng }) {
  const x = 56;
  const cloak: Pt[] = [[x - 6, 30], [x - 16, 46], [x - 18, 82], [x - 8, 84], [x, 80], [x + 8, 84], [x + 18, 82], [x + 16, 46], [x + 6, 30]];
  return (
    <>
      {ground(r)}
      <Mask d={poly(cloak)} />
      <Ink d={wobble(cloak, r, 0.5)} w={1.05} />
      <Fill d={poly([[x + 2, 32], [x + 16, 46], [x + 18, 82], [x + 8, 84], [x + 2, 80]])} o={0.5} />
      <Shade d={Array.from({ length: 4 }, (_, i) => wobble([[x - 10 + i * 6, 50], [x - 12 + i * 6, 80]], r, 0.4)).join(" ")} o={0.5} />
      <Ink d={wobble([[x - 6, 84], [x - 7, GROUND]], r, 0.2) + " " + wobble([[x + 6, 84], [x + 7, GROUND]], r, 0.2)} w={1} />
      {/* kukuleta ve yüzü örten atkı: yalnızca gözler */}
      <Mask d={`M${x - 11} 26 Q${x} 4 ${x + 11} 26 L${x + 8} 38 L${x - 8} 38 Z`} />
      <Ink d={wobble([[x - 11, 28], [x - 9, 16], [x, 8], [x + 9, 16], [x + 11, 28], [x + 8, 38]], r, 0.3) + " " + wobble([[x - 11, 28], [x - 8, 38]], r, 0.3)} w={1} />
      <Fill d={`M${x - 7} 26 Q${x} 14 ${x + 7} 26 L${x + 6} 36 L${x - 6} 36 Z`} dense o={0.8} />
      <Mask d={poly([[x - 6, 22], [x + 6, 22], [x + 6, 26], [x - 6, 26]])} />
      <circle cx={x - 2.8} cy={24} r={1.1} fill="#2b241c" />
      <circle cx={x + 2.8} cy={24} r={1.1} fill="#2b241c" />
      <Ink d={wobble([[x - 7, 27], [x + 7, 27]], r, 0.1) + " " + wobble([[x - 7, 21.5], [x + 7, 21.5]], r, 0.1)} w={0.7} />
      {/* hafif arbalet */}
      <Ink d={strokes([[x + 14, 54], [x + 40, 46]], r, 2, 0.2) + " " + wobble([[x + 34, 38], [x + 38, 47], [x + 42, 56]], r, 0.2) + " " + wobble([[x + 34, 38], [x + 30, 49], [x + 42, 56]], r, 0.1)} w={1} />
      <Ink d={wobble([[x + 22, 52], [x + 48, 44]], r, 0.1)} w={0.6} />
    </>
  );
}

function Shadow({ r }: { r: Rng }) {
  const blob: Pt[] = Array.from({ length: 14 }, (_, i) => {
    const a = Math.PI + (i / 13) * Math.PI;
    const rad = 34 + (r() - 0.5) * 10;
    return [60 + Math.cos(a) * rad * 1.2, GROUND + Math.sin(a) * rad * 1.4] as Pt;
  });
  return (
    <>
      {ground(r)}
      <Mask d={poly(blob)} />
      <Fill d={poly(blob)} o={0.55} />
      <Fill d={poly(blob)} dense o={0.35} />
      <Ink d={wobble(blob, r, 0.8)} w={1} />
      <Shade d={blob.map(([x, y]) => wobble([[x, y], [x + (x - 60) * 0.15 + (r() - 0.5) * 4, y - 5 - r() * 6]], r, 0.2)).join(" ")} o={0.5} />
      {[[48, 58], [70, 56], [59, 66]].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={2.8} fill="#f7f0de" />
          <circle cx={x} cy={y} r={1} fill="#2b241c" />
          <Wash cx={x} cy={y} r={5} color="#c0603a" o={0.45} />
        </g>
      ))}
    </>
  );
}

const DRAW: Record<MonsterSketchKind, (p: { r: Rng }) => ReactNode> = { wolf: Wolf, skeleton: Skeleton, zombie: Zombie, goblin: Goblin, bandit: Bandit, shadow: Shadow };

export function MonsterSketch({ monsterKey, type, name, className }: { monsterKey: string; type?: string; name: string; className?: string }) {
  const kind = monsterSketchKind(monsterKey, type);
  const seed = useMemo(() => seedOf(monsterKey), [monsterKey]);
  const Draw = DRAW[kind];
  return (
    <SketchSvg width={W} height={H} label={`${name} — eskiz`} className={className}>
      <Draw r={rng(seed)} />
    </SketchSvg>
  );
}
