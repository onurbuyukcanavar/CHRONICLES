"use client";
// Karaçam Değirmeni'nin vurucu sahneleri için kodla çizilmiş kurşun kalem eskizleri (özgün, telifsiz).
import { useMemo, type ReactNode } from "react";
import { ellipse, figure, figureOutline, figureShade, hatch, house, pine, rng, scribbles, strokes, trunk, wheel, wobble, type Pose, type Pt, type Rng } from "@/lib/sketch";
import type { SceneSketchKey } from "@/content/sketches";
import { Erase, Fill, Ink, Mask, Shade, Wash } from "./SketchFrame";

export const SCENE_W = 400;
export const SCENE_H = 170;

const LAMP = "#d98a2b";
const DAWN = "#e0a25a";
const ROT = "#6f8a4a";

/** Kapalı çokgen yolu (dolgu/örtü için, titremesiz). */
function poly(pts: readonly Pt[]): string {
  return "M" + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L") + " Z";
}

function circle(cx: number, cy: number, rad: number): string {
  return `M${cx - rad} ${cy} a${rad} ${rad} 0 1 0 ${rad * 2} 0 a${rad} ${rad} 0 1 0 ${-rad * 2} 0`;
}

/** Pelerinli insan: arkası kâğıtla örtülür, gölgeli yarısı taranır. */
function Person({ x, feet, s, r, pose = "stand", hood = false, o = 0.9 }: { x: number; feet: number; s: number; r: Rng; pose?: Pose; hood?: boolean; o?: number }) {
  return (
    <>
      <Mask d={poly(figureOutline(x, feet, s, pose))} />
      <Shade d={figureShade(x, feet, s, r, pose)} o={0.5} w={0.5} />
      <Ink d={figure(x, feet, s, r, pose, hood)} w={0.95} o={o} />
    </>
  );
}

/** Profilden kurt (sağa bakar; dir = -1 sola). Ayaklar y = feet çizgisinde. */
function wolf(x: number, feet: number, s: number, dir: 1 | -1, r: Rng): { body: string; fur: string; eye: Pt; teeth: string } {
  const P = (px: number, py: number): Pt => [x + px * s * dir, feet + py * s];
  const body = [
    wobble([P(-50, -27), P(-40, -24), P(-34, -24), P(-22, -31), P(-6, -33), P(8, -33), P(17, -29), P(21, -35), P(24, -43), P(27, -34), P(31, -32), P(41, -25), P(47, -23), P(45, -19)], r, 0.6),
    wobble([P(45, -19), P(37, -18), P(29, -16), P(24, -10), P(26, 0), P(21, 0), P(17, -11)], r, 0.5),
    wobble([P(17, -11), P(2, -13), P(-14, -14)], r, 0.5),
    wobble([P(-14, -14), P(-17, -6), P(-13, 0), P(-19, 0), P(-27, -8), P(-31, -17), P(-34, -24)], r, 0.5),
    wobble([P(9, -12), P(11, 0), P(7, 0), P(4, -12)], r, 0.4),
    wobble([P(-22, -14), P(-24, -3), P(-21, 0), P(-26, 0), P(-29, -9)], r, 0.4),
    wobble([P(-50, -27), P(-44, -20), P(-34, -21)], r, 0.5),
  ].join(" ");
  // kabarmış sırt tüyleri ve gövde gölgesi
  const furParts: string[] = [];
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const bx = -20 + t * 34;
    const by = -32 + Math.sin(t * Math.PI) * -1.5;
    furParts.push(wobble([P(bx, by), P(bx - 3, by - 4 - r() * 3)], r, 0.3));
  }
  for (let i = 0; i < 12; i++) {
    const bx = -16 + r() * 30;
    furParts.push(wobble([P(bx, -16 - r() * 3), P(bx - 4, -22 - r() * 5)], r, 0.3));
  }
  const teeth = wobble([P(36, -19.5), P(37.5, -17.5), P(39, -19.5), P(40.5, -17.5), P(42, -19.5), P(43.5, -18)], r, 0.15);
  return { body, fur: furParts.join(" "), eye: P(32, -29), teeth };
}

function Koy({ r }: { r: Rng }) {
  const pinesBack: string[] = [];
  const pinesFront: string[] = [];
  for (let x = -6; x < SCENE_W + 10; x += 9 + r() * 8) {
    if (x > 300 && x < 372) continue; // değirmen tepesi için açıklık
    (r() > 0.45 ? pinesFront : pinesBack).push(pine(x, 118 + r() * 3, 22 + r() * 26, r, 3));
  }
  const h1 = house(16, 152, 54, 34, r);
  const h2 = house(86, 154, 40, 26, r);
  return (
    <>
      <Shade d={scribbles(0, 2, SCENE_W, 20, 46, r, 34)} o={0.3} />
      <Shade d={scribbles(0, 22, SCENE_W, 34, 22, r, 26)} o={0.18} />
      <Wash cx={286} cy={114} r={20} color={DAWN} o={0.32} />
      <Ink d={ellipse(286, 118, 20, 20, r, { from: Math.PI, to: Math.PI * 2 })} w={0.8} o={0.6} />
      <Shade d={Array.from({ length: 9 }, (_, i) => { const a = Math.PI + 0.25 + (i / 8) * (Math.PI - 0.5); return wobble([[286 + Math.cos(a) * 25, 118 + Math.sin(a) * 25], [286 + Math.cos(a) * 34, 118 + Math.sin(a) * 34]], r, 0.2); }).join(" ")} o={0.35} />
      <Shade d={pinesBack.join(" ")} o={0.4} w={0.6} />
      <Ink d={pinesFront.join(" ")} w={0.8} o={0.75} />
      {/* uzak tepede değirmen */}
      <Ink d={wobble([[300, 120], [322, 108], [352, 104], [378, 114], [392, 120]], r, 0.5)} w={0.7} o={0.6} />
      <Ink d={strokes([[336, 106], [336, 92], [350, 92], [350, 106]], r, 1, 0.3) + " " + strokes([[333, 93], [343, 84], [353, 93]], r, 1, 0.3)} w={0.7} o={0.75} />
      <Ink d={wheel(357, 100, 7, r, 6)} w={0.5} o={0.7} />
      {/* zemin */}
      <Ink d={wobble([[0, 150], [90, 154], [180, 151], [290, 155], [400, 152]], r, 0.8)} w={0.9} o={0.6} />
      <Shade d={scribbles(140, 156, 240, 12, 28, r, 7)} o={0.35} />
      {/* evler ve ışıklı pencereler */}
      <Mask d={poly([[14, 152], [14, 118], [43, 94], [72, 118], [72, 152]])} />
      <Ink d={h1.d} w={1} />
      <Ink d={h2.d} w={0.9} />
      <Fill d={poly([[16, 118], [43, 95], [70, 118]])} o={0.45} />
      <Fill d={poly([[84, 128], [106, 110], [128, 128]])} o={0.4} />
      <Wash cx={h1.window[0]} cy={h1.window[1]} r={9} color={LAMP} o={0.75} />
      <Wash cx={h2.window[0]} cy={h2.window[1]} r={7} color={LAMP} o={0.7} />
      {/* kuyu */}
      <Fill d={poly([[182, 134], [218, 134], [218, 151], [182, 151]])} o={0.25} />
      <Ink d={ellipse(200, 134, 18, 4.5, r) + " " + wobble([[182, 134], [182, 151]], r, 0.3) + " " + wobble([[218, 134], [218, 151]], r, 0.3) + " " + ellipse(200, 151, 18, 4.5, r, { from: 0, to: Math.PI })} w={1} />
      <Shade d={scribbles(184, 138, 30, 11, 9, r, 5)} o={0.5} w={0.6} />
      <Ink d={wobble([[185, 134], [185, 104]], r, 0.3) + " " + wobble([[215, 134], [215, 104]], r, 0.3) + " " + strokes([[178, 106], [200, 93], [222, 106]], r, 2, 0.4) + " " + wobble([[185, 112], [215, 112]], r, 0.2)} w={1} />
      <Ink d={wobble([[200, 112], [200, 122]], r, 0.1) + " " + strokes([[196, 122], [204, 122], [203, 128], [197, 128], [196, 122]], r, 1, 0.2)} w={0.7} />
      {/* muhtar ve kahraman */}
      <Person x={238} feet={153} s={0.95} r={r} />
      <Person x={164} feet={153} s={1} r={r} pose="walk" hood />
      <Shade d={wobble([[150, 30], [175, 26], [196, 31]], r, 0.4) + " " + wobble([[60, 44], [86, 40], [104, 45]], r, 0.4)} o={0.4} />
    </>
  );
}

function Kurtlar({ r }: { r: Rng }) {
  const far: string[] = [];
  for (let i = 0; i < 26; i++) {
    const x = r() * SCENE_W;
    far.push(trunk(x, 0, 140 - r() * 20, 3 + r() * 4, r));
  }
  const near = [12, 64, 338, 386].map((x) => trunk(x, -4, 160, 12 + r() * 6, r));
  const left = wolf(122, 153, 1.15, 1, r);
  const right = wolf(284, 153, 1.1, -1, r);
  return (
    <>
      <Shade d={far.join(" ")} o={0.3} w={0.6} />
      <Erase d={poly([[0, 86], [400, 92], [400, 124], [0, 120]])} o={0.75} />
      <Erase d={poly([[0, 40], [400, 46], [400, 62], [0, 58]])} o={0.45} />
      <Ink d={near.join(" ")} w={1.1} o={0.8} />
      <Fill d={poly([[6, -4], [18, -4], [19, 160], [5, 160]])} o={0.35} />
      <Fill d={poly([[380, -4], [392, -4], [394, 160], [379, 160]])} o={0.35} />
      <Ink d={wobble([[0, 154], [120, 156], [260, 153], [400, 156]], r, 0.8)} w={0.9} o={0.6} />
      <Shade d={Array.from({ length: 40 }, () => { const x = r() * SCENE_W; const y = 154 + r() * 12; return wobble([[x, y], [x + (r() - 0.5) * 3, y - 4 - r() * 4]], r, 0.2); }).join(" ")} o={0.45} />
      {[left, right].map((w, i) => (
        <g key={i}>
          <Ink d={w.body} w={1.1} />
          <Shade d={w.fur} o={0.55} w={0.55} />
          <Ink d={w.teeth} w={0.5} o={0.8} />
          <circle cx={w.eye[0]} cy={w.eye[1]} r={1.3} fill="#2b241c" />
          <Wash cx={w.eye[0]} cy={w.eye[1]} r={3} color="#b8a23a" o={0.8} />
        </g>
      ))}
      {/* ortada, kılıcını çekmiş kahraman */}
      <Person x={204} feet={155} s={1.05} r={r} hood />
      <Ink d={wobble([[210, 136], [222, 108]], r, 0.2) + " " + wobble([[206, 135], [214, 139]], r, 0.2)} w={1.1} />
      <Shade d={ellipse(204, 120, 60, 26, r, { amp: 1.5 })} o={0.25} />
    </>
  );
}

function Degirmen({ r }: { r: Rng }) {
  const pinesL = Array.from({ length: 7 }, (_, i) => pine(8 + i * 18 + r() * 6, 146, 58 + r() * 34, r, 4));
  const pinesR = Array.from({ length: 4 }, (_, i) => pine(336 + i * 20 + r() * 6, 146, 50 + r() * 30, r, 4));
  const planks = Array.from({ length: 8 }, (_, i) => wobble([[156 + i * 11, 74], [156 + i * 11, 144]], r, 0.4)).join(" ");
  return (
    <>
      <Shade d={hatch(0, 0, SCENE_W, 120, r, { gap: 3.2, angle: 28 })} o={0.42} />
      <Shade d={hatch(0, 0, SCENE_W, 60, r, { gap: 3.4, angle: -32 })} o={0.25} />
      <Mask d={circle(338, 30, 13)} />
      <Ink d={ellipse(338, 30, 13, 13, r)} w={0.7} o={0.6} />
      <Fill d={circle(344, 26, 11)} o={0.4} />
      <Ink d={pinesL.join(" ")} w={0.8} o={0.8} />
      <Fill d={poly([[0, 146], [0, 70], [130, 60], [135, 146]])} o={0.35} />
      <Ink d={pinesR.join(" ")} w={0.8} o={0.75} />
      {/* değirmen binası */}
      <Mask d={poly([[148, 146], [148, 72], [200, 26], [254, 72], [254, 146]])} />
      <Ink d={strokes([[150, 146], [150, 74], [252, 74], [252, 146]], r, 2, 0.5)} w={1.1} />
      <Ink d={strokes([[142, 76], [200, 28], [260, 76]], r, 2, 0.6)} w={1.2} />
      <Fill d={poly([[143, 75], [200, 29], [259, 75]])} dense o={0.55} />
      <Shade d={planks} o={0.35} />
      <Fill d={poly([[150, 74], [176, 74], [176, 146], [150, 146]])} o={0.35} />
      <Ink d={wobble([[186, 146], [186, 120], [200, 110], [214, 120], [214, 146]], r, 0.4)} w={1} />
      <Wash cx={200} cy={132} r={12} color={LAMP} o={0.7} />
      <Ink d={wobble([[222, 88], [236, 88], [236, 100], [222, 100], [222, 88]], r, 0.3)} w={0.8} />
      <Fill d={poly([[222, 88], [236, 88], [236, 100], [222, 100]])} dense o={0.8} />
      {/* kendi kendine dönen çark */}
      <Mask d={circle(268, 120, 37)} />
      <Ink d={wheel(268, 120, 33, r, 10)} w={1} />
      <Shade d={ellipse(268, 120, 44, 44, r, { from: -2.4, to: -1.2 }) + " " + ellipse(268, 120, 47, 47, r, { from: 0.3, to: 1.2 })} o={0.5} w={0.7} />
      {/* kuru dere yatağı */}
      <Ink d={wobble([[150, 168], [230, 158], [300, 156], [400, 150]], r, 0.8)} w={0.8} o={0.6} />
      <Ink d={wobble([[0, 150], [130, 148], [240, 150], [400, 146]], r, 0.8)} w={0.8} o={0.6} />
      <Shade d={Array.from({ length: 12 }, () => ellipse(190 + r() * 200, 154 + r() * 9, 2 + r() * 3, 1.2 + r(), r)).join(" ")} o={0.55} w={0.6} />
      {/* kapıya giden patika ve çatıdaki karga */}
      <Shade d={wobble([[186, 146], [160, 170]], r, 0.5) + " " + wobble([[214, 146], [236, 170]], r, 0.5)} o={0.45} />
      <Ink d={wobble([[196, 30], [199, 26], [202, 29], [205, 25], [208, 30]], r, 0.2)} w={0.8} />
    </>
  );
}

function Kript({ r }: { r: Rng }) {
  const arches = [80, 200, 320];
  const bricks: string[] = [];
  for (const x of [20, 140, 260, 380]) {
    for (let y = 30; y < 118; y += 9) bricks.push(wobble([[x - 18, y], [x + 18, y]], r, 0.3), wobble([[x + (y % 18 ? -6 : 6), y], [x + (y % 18 ? -6 : 6), y + 9]], r, 0.2));
  }
  const runes = Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2;
    const cx = 200 + Math.cos(a) * 66;
    const cy = 146 + Math.sin(a) * 12.5;
    return wobble([[cx - 1.5, cy - 1.5], [cx + 1.5, cy + 1.5]], r, 0.1) + " " + wobble([[cx + 1.5, cy - 1.5], [cx - 0.5, cy + 0.5]], r, 0.1);
  }).join(" ");
  const candles: Pt[] = [[128, 146], [272, 146], [170, 134], [230, 134]];
  return (
    <>
      <Fill d={poly([[0, 0], [400, 0], [400, 120], [0, 120]])} o={0.3} />
      {arches.map((x) => (
        <g key={x}>
          <Mask d={`M${x - 44} 120 L${x - 44} 64 A44 44 0 0 1 ${x + 44} 64 L${x + 44} 120 Z`} />
          <Fill d={`M${x - 40} 120 L${x - 40} 66 A40 40 0 0 1 ${x + 40} 66 L${x + 40} 120 Z`} dense o={0.75} />
          <Ink d={ellipse(x, 66, 44, 44, r, { from: Math.PI, to: Math.PI * 2 }) + " " + ellipse(x, 66, 40, 40, r, { from: Math.PI, to: Math.PI * 2 })} w={1} />
        </g>
      ))}
      <Shade d={bricks.join(" ")} o={0.45} w={0.55} />
      <Ink d={wobble([[0, 120], [400, 120]], r, 0.6)} w={0.9} o={0.7} />
      <Shade d={hatch(0, 120, SCENE_W, 50, r, { gap: 6, angle: 5 })} o={0.25} />
      {/* ritüel çemberi */}
      <Ink d={ellipse(200, 146, 72, 15, r) + " " + ellipse(200, 146, 60, 10.5, r)} w={0.9} />
      <Shade d={runes} o={0.7} w={0.6} />
      {/* diz çökmüş kukuletalı Kemikçi */}
      <Mask d={poly([[184, 146], [188, 122], [200, 104], [212, 122], [216, 146]])} />
      <Ink d={strokes([[184, 146], [188, 122], [194, 110], [200, 104], [206, 110], [212, 122], [216, 146]], r, 2, 0.5) + " " + wobble([[184, 146], [216, 146]], r, 0.4)} w={1.1} />
      <Fill d={poly([[185, 145], [189, 123], [200, 105], [211, 123], [215, 145]])} o={0.45} />
      <Fill d={`M200 110 m-5 0 a5 6 0 1 0 10 0 a5 6 0 1 0 -10 0`} dense o={0.95} />
      {/* iskelet */}
      <Ink d={ellipse(140, 100, 5, 6, r) + " " + wobble([[140, 106], [140, 128]], r, 0.3) + " " + [110, 114, 118].map((y) => wobble([[134, y], [146, y]], r, 0.3)).join(" ") + " " + wobble([[134, 109], [128, 122], [124, 128]], r, 0.3) + " " + wobble([[146, 109], [152, 118], [158, 112]], r, 0.3) + " " + wobble([[140, 128], [135, 146]], r, 0.3) + " " + wobble([[140, 128], [146, 146]], r, 0.3)} w={0.9} />
      <circle cx={138} cy={99} r={1.1} fill="#2b241c" />
      <circle cx={142} cy={99} r={1.1} fill="#2b241c" />
      <Ink d={wobble([[156, 114], [170, 86]], r, 0.3) + " " + wobble([[153, 110], [160, 116]], r, 0.2)} w={1} />
      {/* zombi */}
      <Ink d={ellipse(262, 102, 5, 6, r) + " " + wobble([[262, 108], [258, 128]], r, 0.4) + " " + wobble([[262, 112], [250, 114], [238, 112]], r, 0.4) + " " + wobble([[263, 114], [252, 118], [240, 118]], r, 0.4) + " " + wobble([[258, 128], [254, 146]], r, 0.4) + " " + wobble([[258, 128], [266, 146]], r, 0.4)} w={1} />
      <Wash cx={256} cy={118} r={12} color={ROT} o={0.45} />
      {/* mumlar */}
      {candles.map(([x, y], i) => (
        <g key={i}>
          <Ink d={strokes([[x - 2, y], [x - 2, y - 8], [x + 2, y - 8], [x + 2, y]], r, 1, 0.15)} w={0.7} />
          <Ink d={wobble([[x, y - 9], [x - 1.6, y - 12], [x, y - 16], [x + 1.6, y - 12], [x, y - 9]], r, 0.1)} w={0.6} />
          <Wash cx={x} cy={y - 12} r={8} color={LAMP} o={0.7} />
        </g>
      ))}
      {/* zincirli esirler */}
      <Person x={352} feet={150} s={0.8} r={r} pose="kneel" o={0.8} />
      <Person x={378} feet={150} s={0.75} r={r} pose="kneel" o={0.8} />
      <Shade d={wobble([[352, 70], [354, 100], [352, 124]], r, 0.6) + " " + wobble([[378, 72], [378, 100], [377, 126]], r, 0.6)} o={0.6} w={0.8} />
      <Shade d={scribbles(60, 150, 80, 14, 10, r, 6) + " " + scribbles(290, 155, 50, 10, 6, r, 6)} o={0.5} />
    </>
  );
}

function Safak({ r }: { r: Rng }) {
  const village = [house(318, 104, 16, 10, r).d, house(338, 106, 12, 8, r).d, house(352, 104, 16, 10, r).d].join(" ");
  const birds = Array.from({ length: 5 }, () => {
    const x = 80 + r() * 160;
    const y = 18 + r() * 28;
    const s = 3 + r() * 2;
    return wobble([[x - s, y - s / 2], [x, y], [x + s, y - s / 2]], r, 0.15);
  }).join(" ");
  return (
    <>
      <Wash cx={250} cy={112} r={60} color={DAWN} o={0.5} />
      <Shade d={hatch(0, 0, SCENE_W, 22, r, { gap: 4, angle: 0 })} o={0.2} />
      <Shade d={Array.from({ length: 13 }, (_, i) => { const a = Math.PI + 0.15 + (i / 12) * (Math.PI - 0.3); return wobble([[250 + Math.cos(a) * 30, 112 + Math.sin(a) * 30], [250 + Math.cos(a) * (60 + r() * 30), 112 + Math.sin(a) * (60 + r() * 30)]], r, 0.3); }).join(" ")} o={0.3} />
      <Mask d={`M226 112 A24 24 0 0 1 274 112 Z`} />
      <Ink d={ellipse(250, 112, 24, 24, r, { from: Math.PI, to: Math.PI * 2 })} w={0.9} o={0.7} />
      {/* tepeler */}
      <Mask d={poly([[0, 112], [90, 96], [180, 108], [260, 112], [400, 100], [400, 170], [0, 170]])} />
      <Ink d={wobble([[0, 112], [90, 96], [180, 108], [260, 112], [330, 104], [400, 100]], r, 0.8)} w={0.9} o={0.7} />
      <Ink d={wobble([[0, 132], [110, 124], [230, 132], [400, 126]], r, 0.8)} w={0.7} o={0.45} />
      <Shade d={hatch(0, 112, 150, 18, r, { gap: 4, angle: 10 })} o={0.25} />
      <Ink d={village} w={0.6} o={0.7} />
      {/* uzakta, artık duran değirmen */}
      <Ink d={strokes([[60, 99], [60, 86], [72, 86], [72, 99]], r, 1, 0.3) + " " + strokes([[57, 87], [66, 79], [75, 87]], r, 1, 0.3) + " " + wheel(78, 94, 6, r, 6)} w={0.6} o={0.7} />
      {/* kıvrılan patika */}
      <Ink d={wobble([[40, 170], [120, 150], [210, 134], [300, 112]], r, 0.8)} w={0.8} o={0.6} />
      <Ink d={wobble([[120, 170], [190, 152], [250, 134], [308, 112]], r, 0.8)} w={0.8} o={0.6} />
      <Shade d={scribbles(60, 140, 200, 28, 22, r, 6)} o={0.3} />
      {/* kahraman ve kurtarılan aile */}
      <Person x={178} feet={156} s={0.85} r={r} pose="walk" />
      <Person x={162} feet={158} s={0.9} r={r} pose="walk" />
      <Person x={171} feet={158} s={0.55} r={r} pose="walk" />
      <Person x={140} feet={160} s={0.95} r={r} pose="walk" hood />
      <Ink d={wobble([[147, 130], [152, 160]], r, 0.2)} w={0.8} o={0.7} />
      <Shade d={birds} o={0.7} w={0.7} />
    </>
  );
}

const DRAW: Record<SceneSketchKey, (p: { r: Rng }) => ReactNode> = {
  "karacam-koy": Koy,
  "karacam-kurtlar": Kurtlar,
  "karacam-degirmen": Degirmen,
  "karacam-kript": Kript,
  "karacam-safak": Safak,
};

/** Sahne çizimi (yalnızca içerik; çerçeve SketchSvg ile verilir). Aynı anahtar her zaman aynı çizimi verir. */
export function SceneDrawing({ name }: { name: SceneSketchKey }) {
  const Draw = DRAW[name];
  // Tohum anahtardan türetilir; çizim yeniden render'larda değişmez.
  const seed = useMemo(() => [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7), [name]);
  return <Draw r={rng(seed)} />;
}
