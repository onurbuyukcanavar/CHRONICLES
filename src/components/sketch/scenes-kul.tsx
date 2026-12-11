"use client";
// "Kül Tacı" macerasının sahne eskizleri (400×170, özgün ve telifsiz). Her biri hikâyenin bir dönüm noktasını anlatır.
import type { ReactNode } from "react";
import { ellipse, hatch, house, scribbles, strokes, trunk, wobble, type Pt, type Rng } from "@/lib/sketch";
import { Erase, Fill, Ink, Mask, Shade, Wash } from "./SketchFrame";
import { DAWN, LAMP, MOON, ROT, Person, birds, circle, poly } from "./parts";

const W = 400;
const EMBER = "#c4572e";

/** Damla biçimli alev. */
function flame(x: number, base: number, h: number, r: Rng): string {
  const w = h * 0.32;
  return wobble([[x - w, base], [x - w * 0.9, base - h * 0.45], [x - w * 0.2, base - h * 0.8], [x, base - h], [x + w * 0.35, base - h * 0.7], [x + w * 0.95, base - h * 0.4], [x + w, base], [x - w, base]], r, 0.3);
}

/** Asılı ya da yüzen kâğıt fener. */
function lantern(x: number, y: number, s: number, r: Rng, hang = true): string {
  const hw = 3.2 * s;
  const hh = 4.4 * s;
  return (
    ellipse(x, y, hw, hh, r, { amp: 0.15 }) +
    " " + wobble([[x - hw * 0.6, y - hh], [x + hw * 0.6, y - hh]], r, 0.1) +
    " " + wobble([[x - hw * 0.6, y + hh], [x + hw * 0.6, y + hh]], r, 0.1) +
    (hang ? " " + wobble([[x, y - hh], [x, y - hh - 4 * s]], r, 0.1) : "")
  );
}

/** Kubbeli yapı: gövde + kubbe + alem. */
function dome(x: number, base: number, w: number, h: number, r: Rng): { d: string; shape: string } {
  const top = base - h;
  const dh = w * 0.55;
  const d =
    wobble([[x - w / 2, base], [x - w / 2, top], [x + w / 2, top], [x + w / 2, base]], r, 0.3) +
    " " + ellipse(x, top, w / 2, dh, r, { from: Math.PI, to: Math.PI * 2, amp: 0.2 }) +
    " " + wobble([[x, top - dh], [x, top - dh - 7]], r, 0.1);
  const shape = poly([[x - w / 2, base], [x - w / 2, top], [x - w / 2.4, top - dh * 0.6], [x, top - dh], [x + w / 2.4, top - dh * 0.6], [x + w / 2, top], [x + w / 2, base]]);
  return { d, shape };
}

/** İnce minare. */
function minaret(x: number, base: number, h: number, r: Rng): { d: string; shape: string } {
  const top = base - h;
  const d = wobble([[x - 3, base], [x - 3, top], [x, top - 10], [x + 3, top], [x + 3, base]], r, 0.2) + " " + wobble([[x - 5, top + h * 0.3], [x + 5, top + h * 0.3]], r, 0.1);
  return { d, shape: poly([[x - 3, base], [x - 3, top], [x, top - 10], [x + 3, top], [x + 3, base]]) };
}

/** Kısa dalga çizgileri. */
function waves(x: number, y: number, w: number, h: number, n: number, r: Rng): string {
  return Array.from({ length: n }, () => {
    const wx = x + r() * w;
    const wy = y + r() * h;
    const l = 6 + r() * 10;
    return wobble([[wx, wy], [wx + l / 3, wy - 1.5], [wx + (2 * l) / 3, wy + 0.5], [wx + l, wy - 1]], r, 0.15);
  }).join(" ");
}

/** Merkezden dışa ışınlar. */
function rays(cx: number, cy: number, n: number, r0: number, r1: number, r: Rng, from = 0, to = Math.PI * 2): string {
  return Array.from({ length: n }, (_, i) => {
    const a = from + ((to - from) * (i + 0.5)) / n;
    return wobble([[cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]], r, 0.3);
  }).join(" ");
}

/** Taç olmaya çalışan kül şeritleri (dönen yarım elipsler). */
function ashCrown(cx: number, cy: number, rx: number, n: number, r: Rng, gap = false): string {
  return Array.from({ length: n }, (_, i) => {
    const tilt = (i - (n - 1) / 2) * 0.12;
    const ry = rx * (0.22 + i * 0.03);
    const from = gap ? Math.PI * 1.1 : Math.PI * 0.9;
    const to = gap ? Math.PI * 1.85 + tilt : Math.PI * 2.1;
    return ellipse(cx, cy - i * 1.6, rx - i * 1.5, ry, r, { from, to, amp: 0.5 });
  }).join(" ");
}

/** Yükselen kül/kıvılcım noktaları. */
function ash(x: number, y: number, w: number, h: number, n: number, r: Rng): string {
  return Array.from({ length: n }, () => {
    const ax = x + r() * w;
    const ay = y + r() * h;
    return wobble([[ax, ay], [ax + 0.8, ay - 1.4]], r, 0.1);
  }).join(" ");
}

// ─────────────────────────────── Sahneler ───────────────────────────────

/** Batan esir kadırgası: yan yatmış gövde, kırık direk, alevler, kara ırmakta yüzen figürler. */
function Kadirga({ r }: { r: Rng }) {
  const hull: Pt[] = [[70, 104], [330, 82], [318, 118], [270, 134], [120, 140], [84, 126]];
  const oars = Array.from({ length: 9 }, (_, i) => {
    const x = 120 + i * 22;
    const y = 128 - i * 1.6;
    return wobble([[x, y], [x - 14 + r() * 6, y + 26 + r() * 6]], r, 0.3);
  }).join(" ");
  return (
    <>
      <Fill d={poly([[0, 0], [W, 0], [W, 118], [0, 118]])} o={0.5} />
      <Wash cx={250} cy={70} r={70} color={EMBER} o={0.32} />
      <Wash cx={230} cy={60} r={30} color={LAMP} o={0.45} />
      {/* kıyı siluetinde sazlar */}
      <Shade d={Array.from({ length: 40 }, (_, i) => wobble([[i * 10 + r() * 4, 118], [i * 10 + r() * 6 - 2, 100 - r() * 14]], r, 0.4)).join(" ")} o={0.55} />
      <Mask d={poly([[0, 118], [W, 114], [W, 170], [0, 170]])} />
      <Shade d={waves(0, 120, W, 46, 60, r)} o={0.45} />
      <Erase d={poly([[160, 140], [320, 136], [340, 170], [150, 170]])} o={0.25} />
      <Wash cx={240} cy={150} r={40} color={LAMP} o={0.18} />
      {/* gövde */}
      <Mask d={poly(hull)} />
      <Ink d={strokes([...hull, hull[0]], r, 2, 0.5)} w={1.15} />
      <Shade d={hatch(84, 96, 240, 44, r, { gap: 2.6, angle: 12 })} o={0.5} />
      <Ink d={wobble([[90, 118], [320, 98]], r, 0.4) + " " + wobble([[100, 128], [300, 112]], r, 0.4)} w={0.8} o={0.7} />
      <Ink d={oars} w={0.8} o={0.75} />
      {/* kafes kapakları */}
      <Ink d={Array.from({ length: 5 }, (_, i) => strokes([[140 + i * 30, 112 - i * 2.4], [156 + i * 30, 111 - i * 2.4], [156 + i * 30, 121 - i * 2.4], [140 + i * 30, 122 - i * 2.4], [140 + i * 30, 112 - i * 2.4]], r, 1, 0.2)).join(" ")} w={0.7} />
      {/* kırık direk ve yırtık yelken */}
      <Ink d={strokes([[220, 92], [236, 20]], r, 2, 0.3) + " " + wobble([[236, 20], [246, 26]], r, 0.3)} w={1.4} />
      <Ink d={wobble([[230, 40], [290, 50], [284, 70], [262, 64], [270, 84], [228, 74]], r, 0.6)} w={0.9} />
      <Shade d={hatch(232, 44, 50, 36, r, { gap: 3, angle: 70 })} o={0.35} />
      {/* alevler */}
      {[[200, 96, 26], [246, 90, 34], [282, 88, 20]].map(([x, b, h], i) => (
        <g key={i}>
          <Mask d={poly([[x - h * 0.32, b], [x, b - h], [x + h * 0.32, b]])} />
          <Ink d={flame(x, b, h, r) + " " + flame(x + 2, b, h * 0.55, r)} w={0.8} />
        </g>
      ))}
      <Shade d={ash(150, 0, 200, 80, 60, r)} o={0.6} w={0.6} />
      {/* sudaki figürler: kahraman ve ona uzanan kız */}
      <Mask d={ellipse(110, 156, 16, 5, r)} />
      <Ink d={ellipse(110, 156, 16, 4, r) + " " + circle(104, 150, 4.5) + " " + wobble([[110, 150], [122, 140]], r, 0.3)} w={0.9} />
      <Mask d={ellipse(140, 150, 12, 4, r)} />
      <Ink d={ellipse(140, 151, 12, 3.5, r) + " " + circle(144, 145, 4) + " " + wobble([[138, 146], [124, 140]], r, 0.3)} w={0.9} />
      <Shade d={birds(r, 5, 40, 10, 120, 30, 3)} o={0.5} />
    </>
  );
}

/** Zeytinlikte son kamp: ateşin başında dört yoldaş, uzakta şenlik ışıklarıyla turuncuya boyanmış ufuk. */
function Kamp({ r }: { r: Rng }) {
  const olive = (x: number, base: number, s: number) =>
    trunk(x, base - 40 * s, base, 7 * s, r) +
    " " + wobble([[x, base - 30 * s], [x - 26 * s, base - 50 * s]], r, 0.4) +
    " " + wobble([[x, base - 34 * s], [x + 22 * s, base - 56 * s]], r, 0.4) +
    " " + scribbles(x - 46 * s, base - 80 * s, 92 * s, 36 * s, 26, r, 8);
  return (
    <>
      <Fill d={poly([[0, 0], [W, 0], [W, 96], [0, 96]])} o={0.45} />
      {/* yıldızlar */}
      <Erase d={Array.from({ length: 34 }, () => circle(r() * W, r() * 60, 0.9 + r() * 0.6)).join(" ")} o={0.9} />
      {/* uzaktaki Anzara: ufukta minik kubbeler ve turuncu parıltı */}
      <Wash cx={320} cy={98} r={60} color={LAMP} o={0.35} />
      <Ink d={wobble([[250, 98], [262, 92], [270, 98], [280, 88], [292, 98], [300, 80], [304, 98], [320, 90], [336, 98], [350, 84], [356, 98], [390, 98]], r, 0.3)} w={0.7} o={0.6} />
      <Mask d={poly([[0, 98], [W, 96], [W, 170], [0, 170]])} />
      <Ink d={wobble([[0, 98], [W, 96]], r, 0.5)} w={0.7} o={0.6} />
      <Shade d={scribbles(0, 100, W, 66, 50, r, 10)} o={0.28} />
      {/* zeytin ağaçları */}
      <Ink d={olive(64, 128, 1.2)} w={0.85} o={0.85} />
      <Ink d={olive(352, 118, 0.8)} w={0.8} o={0.7} />
      {/* ateş */}
      <Wash cx={200} cy={136} r={48} color={LAMP} o={0.5} />
      <Wash cx={200} cy={140} r={18} color={EMBER} o={0.45} />
      <Ink d={flame(200, 146, 22, r) + " " + flame(194, 146, 12, r) + " " + flame(207, 146, 14, r)} w={0.9} />
      <Ink d={wobble([[184, 148], [216, 144]], r, 0.3) + " " + wobble([[186, 144], [214, 150]], r, 0.3)} w={1} />
      <Shade d={ash(180, 80, 40, 50, 18, r)} o={0.6} />
      {/* yoldaşlar: uzanmış Nare, oturan Elvan, Kuzgun ve kahraman */}
      <Mask d={poly([[226, 150], [290, 148], [292, 156], [226, 158]])} />
      <Ink d={wobble([[232, 154], [286, 150]], r, 0.4) + " " + circle(230, 150, 5) + " " + wobble([[250, 152], [256, 140], [262, 132]], r, 0.3)} w={0.9} />
      <Shade d={rays(262, 128, 6, 3, 8, r)} o={0.5} />
      <Person x={150} feet={158} s={1.05} r={r} pose="kneel" />
      <Person x={118} feet={160} s={1.15} r={r} pose="kneel" hood />
      <Person x={318} feet={160} s={1.2} r={r} pose="kneel" />
      {/* Elvan'ın dayalı kalkanı */}
      <Mask d={ellipse(344, 150, 10, 13, r)} />
      <Ink d={ellipse(344, 150, 10, 13, r) + " " + ellipse(344, 152, 4, 4, r, { from: Math.PI, to: Math.PI * 2 }) + " " + rays(344, 152, 5, 5, 9, r, Math.PI, Math.PI * 2)} w={0.85} />
    </>
  );
}

/** Sazköy: kazıklar üstünde kulübeler, kemik çanlar, sisin içinde kayıklar. */
function Sazkoy({ r }: { r: Rng }) {
  const hut = (x: number, base: number, w: number, h: number) => {
    const hb = house(x, base - 18, w, h, r);
    const legs = [x - w / 2 + 3, x - w / 6, x + w / 6, x + w / 2 - 3].map((lx) => wobble([[lx, base - 18], [lx + r() * 2 - 1, base + 6]], r, 0.3)).join(" ");
    return { d: hb.d + " " + legs, window: hb.window };
  };
  const huts = [hut(70, 118, 60, 34), hut(170, 108, 50, 30), hut(300, 116, 66, 36)];
  return (
    <>
      <Wash cx={320} cy={30} r={50} color={DAWN} o={0.25} />
      <Shade d={Array.from({ length: 70 }, (_, i) => wobble([[i * 6 + r() * 3, 126], [i * 6 + r() * 6 - 3, 90 - r() * 30]], r, 0.5)).join(" ")} o={0.4} />
      <Erase d={poly([[0, 70], [W, 64], [W, 96], [0, 102]])} o={0.55} />
      {huts.map((h, i) => (
        <g key={i}>
          <Ink d={h.d} w={0.9} />
          <Wash cx={h.window[0]} cy={h.window[1]} r={6} color={LAMP} o={0.5} />
        </g>
      ))}
      <Shade d={hatch(40, 74, 60, 26, r, { gap: 3, angle: 60 }) + " " + hatch(270, 70, 60, 28, r, { gap: 3, angle: 60 })} o={0.3} />
      {/* kemik çanlar */}
      {[110, 124, 138, 214, 228].map((x, i) => (
        <Ink key={i} d={wobble([[x, 64 + (i % 2) * 6], [x, 78 + (i % 2) * 6]], r, 0.1) + " " + ellipse(x, 82 + (i % 2) * 6, 2.2, 3.2, r)} w={0.7} />
      ))}
      <Ink d={wobble([[100, 64], [146, 66]], r, 0.3) + " " + wobble([[206, 66], [236, 64]], r, 0.3)} w={0.7} o={0.6} />
      {/* su ve sis */}
      <Mask d={poly([[0, 126], [W, 122], [W, 170], [0, 170]])} />
      <Shade d={waves(0, 128, W, 40, 50, r)} o={0.4} />
      <Erase d={poly([[0, 112], [W, 104], [W, 132], [0, 138]])} o={0.45} />
      {/* kayıklar ve kayıkçı */}
      <Mask d={poly([[210, 150], [290, 148], [280, 158], [220, 158]])} />
      <Ink d={strokes([[204, 148], [292, 146], [280, 158], [218, 158], [204, 148]], r, 2, 0.3)} w={1} />
      <Person x={250} feet={148} s={0.9} r={r} hood />
      <Ink d={wobble([[262, 112], [284, 168]], r, 0.3)} w={0.9} />
      <Ink d={wobble([[40, 150], [96, 150], [90, 156], [46, 156], [40, 150]], r, 0.3)} w={0.8} o={0.6} />
      <Shade d={birds(r, 4, 20, 20, 140, 30, 3)} o={0.5} />
    </>
  );
}

/** Elvan: fırtınalı köprüde, iki kurdeleli kılıcı ve yükselen güneş kalkanıyla meydan okuyan şövalye. */
function Elvan({ r }: { r: Rng }) {
  return (
    <>
      <Fill d={poly([[0, 0], [W, 0], [W, 170], [0, 170]])} o={0.35} />
      <Shade d={hatch(0, 0, W, 90, r, { gap: 3.2, angle: -25 })} o={0.3} />
      <Ink d={wobble([[300, 0], [290, 22], [302, 30], [286, 60]], r, 0.4)} w={0.9} o={0.6} />
      {/* köprü */}
      <Mask d={poly([[0, 130], [W, 124], [W, 140], [0, 146]])} />
      <Ink d={strokes([[0, 130], [W, 124]], r, 2, 0.4) + " " + strokes([[0, 146], [W, 140]], r, 2, 0.4)} w={1.1} />
      <Shade d={Array.from({ length: 20 }, (_, i) => wobble([[i * 20 + r() * 3, 131 - i * 0.3], [i * 20 + r() * 3, 145 - i * 0.3]], r, 0.2)).join(" ")} o={0.5} />
      <Shade d={hatch(0, 146, W, 24, r, { gap: 2.4, angle: 80 })} o={0.5} />
      {/* karşıdaki kül şövalyesi */}
      <Person x={318} feet={126} s={1.5} r={r} />
      <Wash cx={318} cy={86} r={18} color={EMBER} o={0.5} />
      <Ink d={strokes([[334, 100], [360, 60]], r, 2, 0.2)} w={1.4} />
      <Shade d={ash(290, 40, 60, 80, 30, r)} o={0.6} />
      {/* Elvan */}
      <Person x={150} feet={130} s={1.9} r={r} />
      <Wash cx={128} cy={96} r={26} color={DAWN} o={0.45} />
      <Mask d={ellipse(126, 96, 18, 24, r)} />
      <Ink d={strokes([[108, 80], [144, 80], [144, 100], [126, 122], [108, 100], [108, 80]], r, 2, 0.3)} w={1.1} />
      <Ink d={ellipse(126, 100, 7, 7, r, { from: Math.PI, to: Math.PI * 2 }) + " " + wobble([[114, 100], [138, 100]], r, 0.2) + " " + rays(126, 100, 7, 9, 15, r, Math.PI, Math.PI * 2)} w={0.85} />
      <Ink d={strokes([[166, 98], [196, 46]], r, 2, 0.2) + " " + strokes([[160, 92], [174, 102]], r, 1, 0.2)} w={1.3} />
      {/* iki kurdele */}
      <Ink d={wobble([[168, 96], [180, 104], [176, 116], [188, 124]], r, 0.5) + " " + wobble([[168, 98], [174, 112], [166, 122], [172, 134]], r, 0.5)} w={0.8} />
      <Wash cx={180} cy={114} r={8} color={DAWN} o={0.5} />
    </>
  );
}

/** Kara Nine'nin kulübesi: söğüt dallarında kemik muskalar, pencereden sızan yeşil ateş. */
function Nine({ r }: { r: Rng }) {
  const willow = (x: number, base: number) =>
    trunk(x, base - 70, base, 12, r) +
    " " + Array.from({ length: 14 }, (_, i) => {
      const sx = x - 50 + i * 8 + r() * 4;
      return wobble([[x + (sx - x) * 0.3, base - 70], [sx, base - 76], [sx + 2, base - 40 - r() * 20]], r, 0.5);
    }).join(" ");
  const hb = house(250, 108, 80, 46, r);
  return (
    <>
      <Fill d={poly([[0, 0], [W, 0], [W, 170], [0, 170]])} o={0.3} />
      <Erase d={poly([[0, 40], [W, 30], [W, 100], [0, 110]])} o={0.5} />
      <Ink d={willow(84, 140)} w={0.85} o={0.8} />
      {/* muskalar */}
      {[52, 70, 98, 116].map((x, i) => (
        <Ink key={i} d={wobble([[x, 74], [x, 90 + i * 3]], r, 0.1) + " " + (i % 2 ? circle(x, 94 + i * 3, 3) : wobble([[x - 3, 92 + i * 3], [x, 99 + i * 3], [x + 3, 92 + i * 3]], r, 0.1))} w={0.75} />
      ))}
      {/* kulübe ve kazıklar */}
      <Mask d={poly([[206, 108], [294, 108], [294, 64], [250, 50], [206, 64]])} />
      <Ink d={hb.d + " " + [214, 236, 264, 286].map((x) => wobble([[x, 108], [x + r() * 3, 140]], r, 0.3)).join(" ")} w={0.95} />
      <Shade d={hatch(206, 62, 88, 46, r, { gap: 2.8, angle: 30 })} o={0.4} />
      <Wash cx={hb.window[0]} cy={hb.window[1]} r={20} color={ROT} o={0.6} />
      <Wash cx={hb.window[0]} cy={hb.window[1]} r={8} color={ROT} o={0.7} />
      {/* bacadan yeşil duman */}
      <Ink d={wobble([[270, 56], [270, 44], [276, 44], [276, 58]], r, 0.2)} w={0.8} />
      <Shade d={wobble([[273, 42], [266, 30], [278, 20], [268, 6]], r, 1) + " " + wobble([[276, 40], [284, 28], [276, 16]], r, 1)} o={0.5} />
      <Wash cx={274} cy={24} r={14} color={ROT} o={0.3} />
      {/* kara su ve sisteki yeşil ışıklar */}
      <Mask d={poly([[0, 140], [W, 136], [W, 170], [0, 170]])} />
      <Shade d={waves(0, 142, W, 26, 40, r)} o={0.4} />
      {[[340, 120], [366, 104], [384, 126]].map(([x, y], i) => <Wash key={i} cx={x} cy={y} r={5} color={ROT} o={0.6} />)}
      {/* kapıya yürüyen iki figür */}
      <Person x={170} feet={150} s={0.9} r={r} pose="walk" hood />
      <Person x={150} feet={152} s={1.05} r={r} pose="walk" />
    </>
  );
}

/** Yanık Manastır: çatısı göğe açık kütüphane, kararmış çan kulesi, taş nişlerde saklanmış kitaplar. */
function Manastir({ r }: { r: Rng }) {
  const shelves = Array.from({ length: 6 }, (_, i) => wobble([[150, 70 + i * 13], [330, 66 + i * 13]], r, 0.4)).join(" ");
  const books = Array.from({ length: 50 }, () => {
    const x = 154 + r() * 170;
    const row = Math.floor(r() * 5);
    const y = 70 + row * 13;
    return wobble([[x, y], [x + r() * 2 - 1, y - 9]], r, 0.15);
  }).join(" ");
  return (
    <>
      <Wash cx={300} cy={30} r={60} color={DAWN} o={0.3} />
      <Shade d={birds(r, 6, 200, 6, 160, 30, 3)} o={0.55} />
      {/* yanık çan kulesi */}
      <Mask d={poly([[60, 150], [60, 30], [70, 18], [96, 22], [104, 40], [104, 150]])} />
      <Ink d={strokes([[60, 150], [60, 30], [70, 18], [80, 26], [96, 22], [104, 40], [104, 150]], r, 2, 0.4)} w={1.1} />
      <Fill d={poly([[60, 150], [60, 30], [70, 18], [80, 26], [96, 22], [104, 40], [104, 150]])} o={0.7} />
      <Erase d={ellipse(82, 54, 9, 14, r)} o={0.9} />
      <Ink d={ellipse(82, 56, 7, 10, r, { from: Math.PI, to: Math.PI * 2 })} w={0.8} />
      {/* yıkık duvarlar ve raflar */}
      <Mask d={poly([[140, 150], [140, 56], [170, 48], [200, 60], [240, 44], [290, 58], [340, 50], [340, 150]])} />
      <Ink d={strokes([[140, 150], [140, 56], [170, 48], [200, 60], [240, 44], [290, 58], [340, 50], [340, 150]], r, 2, 0.5)} w={1} />
      <Shade d={hatch(140, 50, 200, 100, r, { gap: 3.4, angle: 40 })} o={0.25} />
      <Ink d={shelves} w={0.7} />
      <Shade d={books} o={0.7} w={0.7} />
      {/* yanık kitap külleri */}
      <Shade d={ash(150, 40, 190, 40, 30, r)} o={0.5} />
      {/* kemerli kapı ve kapıdaki iki figür */}
      <Mask d={poly([[214, 150], [214, 126], [240, 112], [266, 126], [266, 150]])} />
      <Ink d={wobble([[214, 150], [214, 126]], r, 0.2) + " " + ellipse(240, 126, 26, 14, r, { from: Math.PI, to: Math.PI * 2 }) + " " + wobble([[266, 126], [266, 150]], r, 0.2)} w={1} />
      <Fill d={poly([[218, 150], [218, 128], [240, 116], [262, 128], [262, 150]])} dense o={0.6} />
      <Wash cx={240} cy={138} r={10} color={LAMP} o={0.5} />
      <Person x={240} feet={150} s={0.8} r={r} />
      {/* zemin */}
      <Ink d={wobble([[0, 150], [W, 148]], r, 0.5)} w={0.8} o={0.7} />
      <Shade d={scribbles(0, 152, W, 16, 30, r, 10)} o={0.3} />
      <Person x={370} feet={160} s={1.2} r={r} hood />
    </>
  );
}

/** Anzara: kubbeler, minareler, fenerlerle donanmış köprüler; solda Şafak Kulesi, ortada Gümüş Saray adası. */
function Anzara({ r }: { r: Rng }) {
  const domes = [dome(120, 100, 30, 26, r), dome(170, 96, 22, 20, r), dome(240, 92, 44, 30, r), dome(300, 100, 26, 22, r), dome(350, 98, 34, 24, r)];
  const mins = [minaret(96, 100, 52, r), minaret(214, 94, 60, r), minaret(274, 92, 58, r), minaret(378, 98, 46, r)];
  const string = (x0: number, x1: number, y: number, sag: number) => {
    const pts: Pt[] = Array.from({ length: 11 }, (_, i) => {
      const t = i / 10;
      return [x0 + (x1 - x0) * t, y + Math.sin(Math.PI * t) * sag];
    });
    return { line: wobble(pts, r, 0.2), lamps: pts.slice(1, -1).map(([x, yy]) => [x, yy + 5] as Pt) };
  };
  const s1 = string(0, 200, 112, 10);
  const s2 = string(200, W, 110, 12);
  return (
    <>
      <Wash cx={250} cy={40} r={80} color={DAWN} o={0.28} />
      {/* Şafak Kulesi ve sönmeyen ateş */}
      <Mask d={poly([[24, 110], [28, 22], [52, 22], [56, 110]])} />
      <Ink d={strokes([[24, 110], [28, 22], [52, 22], [56, 110]], r, 2, 0.3) + " " + wobble([[26, 60], [54, 60]], r, 0.2)} w={1} />
      <Wash cx={40} cy={14} r={14} color={LAMP} o={0.6} />
      <Ink d={flame(40, 22, 14, r)} w={0.8} />
      {/* şehir siluetleri */}
      {[...mins, ...domes].map((b, i) => (
        <g key={i}>
          <Mask d={b.shape} />
          <Ink d={b.d} w={0.85} />
        </g>
      ))}
      <Shade d={hatch(84, 70, 300, 34, r, { gap: 3, angle: 60 })} o={0.25} />
      <Wash cx={240} cy={64} r={22} color={MOON} o={0.35} />
      {/* ırmak ve köprüler */}
      <Mask d={poly([[0, 104], [W, 100], [W, 170], [0, 170]])} />
      <Ink d={wobble([[0, 104], [W, 100]], r, 0.4)} w={0.8} o={0.7} />
      <Ink d={[0, 1, 2].map((i) => ellipse(60 + i * 140, 150, 40, 22, r, { from: Math.PI, to: Math.PI * 2 })).join(" ") + " " + wobble([[0, 128], [W, 126]], r, 0.4)} w={1} />
      <Shade d={waves(0, 150, W, 18, 40, r)} o={0.4} />
      {/* fener dizileri */}
      <Ink d={s1.line + " " + s2.line} w={0.6} o={0.7} />
      {[...s1.lamps, ...s2.lamps].map(([x, y], i) => (
        <g key={i}>
          <Wash cx={x} cy={y} r={5} color={LAMP} o={0.55} />
          <Ink d={lantern(x, y, 0.8, r, false)} w={0.6} />
        </g>
      ))}
      <Person x={200} feet={126} s={0.7} r={r} pose="walk" />
      <Person x={214} feet={126} s={0.6} r={r} pose="walk" />
    </>
  );
}

/** Fener İskelesi: denize uzanan iskele, ucunda ayaklarını suya sarkıtmış iki figür, akşam güneşi ve yüzen fenerler. */
function Fener({ r }: { r: Rng }) {
  return (
    <>
      <Wash cx={300} cy={92} r={70} color={DAWN} o={0.45} />
      <Wash cx={300} cy={92} r={22} color={LAMP} o={0.5} />
      <Ink d={ellipse(300, 96, 20, 20, r, { from: Math.PI, to: Math.PI * 2 })} w={0.8} o={0.7} />
      <Shade d={birds(r, 7, 180, 20, 160, 40, 3.5)} o={0.6} />
      <Ink d={wobble([[0, 96], [W, 96]], r, 0.3)} w={0.7} o={0.6} />
      <Shade d={waves(0, 100, W, 66, 70, r)} o={0.35} />
      <Erase d={poly([[270, 100], [330, 100], [360, 170], [240, 170]])} o={0.3} />
      {/* iskele */}
      <Mask d={poly([[0, 124], [210, 112], [210, 120], [0, 136]])} />
      <Ink d={strokes([[0, 124], [210, 112]], r, 2, 0.3) + " " + strokes([[0, 136], [210, 120]], r, 2, 0.3) + " " + wobble([[210, 112], [210, 120]], r, 0.1)} w={1.1} />
      <Shade d={Array.from({ length: 14 }, (_, i) => wobble([[i * 15, 124 - i * 0.85], [i * 15, 136 - i * 1.1]], r, 0.1)).join(" ")} o={0.6} />
      <Ink d={[20, 80, 140, 200].map((x) => wobble([[x, 134 - x * 0.07], [x, 160]], r, 0.2)).join(" ")} w={0.9} />
      <Ink d={[60, 120, 180].map((x) => wobble([[x, 126 - x * 0.06], [x, 104 - x * 0.06]], r, 0.2)).join(" ")} w={0.9} />
      {/* iskelenin ucunda iki figür */}
      <Person x={186} feet={118} s={1.0} r={r} pose="kneel" />
      <Person x={204} feet={117} s={0.95} r={r} pose="kneel" />
      <Ink d={wobble([[184, 118], [186, 132]], r, 0.2) + " " + wobble([[204, 117], [208, 130]], r, 0.2)} w={0.8} />
      {/* denizdeki fenerler */}
      {[[240, 128], [262, 142], [292, 124], [320, 150], [350, 132], [378, 116], [230, 156]].map(([x, y], i) => (
        <g key={i}>
          <Wash cx={x} cy={y} r={7} color={LAMP} o={0.55} />
          <Ink d={lantern(x, y, 0.9, r, false) + " " + wobble([[x - 4, y + 5], [x + 4, y + 5]], r, 0.1)} w={0.6} />
        </g>
      ))}
    </>
  );
}

/** Arınma Töreni: terasın kürsüsünde kollarını açan Naip, başının üstünde dönen yarım taç; aşağıda fenerli kalabalık. */
function Toren({ r }: { r: Rng }) {
  const crowd = Array.from({ length: 46 }, () => {
    const x = r() * W;
    const y = 150 + r() * 18;
    return circle(x, y - 8, 2.4 + r()) + " " + wobble([[x - 4, y + 4], [x - 3, y - 4], [x + 3, y - 4], [x + 4, y + 4]], r, 0.2);
  }).join(" ");
  return (
    <>
      <Fill d={poly([[0, 0], [W, 0], [W, 170], [0, 170]])} o={0.38} />
      <Erase d={poly([[120, 0], [280, 0], [300, 120], [100, 120]])} o={0.55} />
      {/* yarım taç: dönen kül şeritleri */}
      <Wash cx={200} cy={34} r={36} color={EMBER} o={0.35} />
      <Ink d={ashCrown(200, 40, 40, 6, r, true)} w={0.75} o={0.8} />
      <Shade d={ash(150, 6, 100, 50, 40, r)} o={0.6} />
      {/* teras ve kürsü */}
      <Mask d={poly([[60, 124], [340, 124], [360, 138], [40, 138]])} />
      <Ink d={strokes([[60, 124], [340, 124], [360, 138], [40, 138], [60, 124]], r, 2, 0.4)} w={1} />
      <Ink d={Array.from({ length: 14 }, (_, i) => wobble([[52 + i * 22, 138], [52 + i * 22, 146]], r, 0.1)).join(" ")} w={0.7} />
      <Mask d={poly([[184, 124], [216, 124], [212, 104], [188, 104]])} />
      <Ink d={strokes([[184, 124], [188, 104], [212, 104], [216, 124]], r, 1, 0.2)} w={0.9} />
      {/* Naip: kollar açık */}
      <Person x={200} feet={104} s={1.35} r={r} />
      <Ink d={wobble([[192, 70], [172, 56], [164, 50]], r, 0.3) + " " + wobble([[208, 70], [228, 56], [236, 50]], r, 0.3)} w={1} />
      <Wash cx={200} cy={66} r={22} color={MOON} o={0.3} />
      {/* mühürlü kuyruk ve diz çöken dokumacı */}
      <Person x={246} feet={124} s={0.95} r={r} pose="kneel" />
      <Ink d={wobble([[230, 104], [222, 86], [214, 70], [206, 52]], r, 0.8)} w={0.6} o={0.7} />
      {[268, 288, 306, 324].map((x, i) => <Person key={i} x={x} feet={124} s={0.9 - i * 0.04} r={r} />)}
      {/* zincirli kız */}
      <Person x={110} feet={124} s={0.9} r={r} />
      <Ink d={wobble([[104, 100], [116, 100]], r, 0.2) + " " + Array.from({ length: 4 }, (_, i) => ellipse(98 - i * 4, 104 + i * 3, 2, 1.4, r)).join(" ")} w={0.7} />
      {/* kalabalık ve fenerler */}
      <Mask d={poly([[0, 148], [W, 148], [W, 170], [0, 170]])} />
      <Ink d={crowd} w={0.6} o={0.7} />
      {Array.from({ length: 10 }, (_, i) => [20 + i * 40 + r() * 10, 142 + r() * 6] as Pt).map(([x, y], i) => (
        <g key={i}>
          <Wash cx={x} cy={y} r={5} color={LAMP} o={0.5} />
          <Ink d={lantern(x, y, 0.7, r)} w={0.5} />
        </g>
      ))}
    </>
  );
}

/** Kül Kalesi: uçurumların üstünde kara bazalt kuleler, dönen fırtına, şimşek ve kayaya oyulmuş merdiven. */
function Kale({ r }: { r: Rng }) {
  const towers: [number, number, number][] = [[160, 30, 18], [196, 14, 22], [232, 36, 16], [262, 50, 14]];
  return (
    <>
      <Fill d={poly([[0, 0], [W, 0], [W, 170], [0, 170]])} o={0.42} />
      {/* fırtına girdabı */}
      <Ink d={[0, 1, 2, 3].map((i) => ellipse(210, 24, 60 + i * 34, 12 + i * 6, r, { from: Math.PI * (0.1 + i * 0.1), to: Math.PI * (1.7 + i * 0.1), amp: 1 })).join(" ")} w={0.7} o={0.55} />
      <Wash cx={210} cy={40} r={60} color={EMBER} o={0.3} />
      <Ink d={wobble([[300, 0], [312, 30], [300, 36], [320, 74]], r, 0.3)} w={1.1} />
      <Erase d={wobble([[300, 0], [312, 30], [300, 36], [320, 74]], r, 0.3)} o={0.4} />
      {/* uçurum */}
      <Mask d={poly([[110, 170], [130, 96], [150, 80], [280, 78], [300, 100], [320, 170]])} />
      <Ink d={strokes([[110, 170], [130, 96], [150, 80], [280, 78], [300, 100], [320, 170]], r, 2, 0.8)} w={1} />
      <Shade d={hatch(116, 84, 200, 86, r, { gap: 2.6, angle: 75 })} o={0.5} />
      {/* kuleler */}
      {towers.map(([x, top, w], i) => (
        <g key={i}>
          <Mask d={poly([[x - w / 2, 82], [x - w / 2, top], [x, top - 12], [x + w / 2, top], [x + w / 2, 82]])} />
          <Ink d={strokes([[x - w / 2, 82], [x - w / 2, top], [x, top - 12], [x + w / 2, top], [x + w / 2, 82]], r, 2, 0.3)} w={1} />
          <Fill d={poly([[x - w / 2, 82], [x - w / 2, top], [x, top - 12], [x + w / 2, top], [x + w / 2, 82]])} dense o={0.75} />
          <Wash cx={x} cy={top + 14} r={4} color={EMBER} o={0.7} />
        </g>
      ))}
      <Ink d={wobble([[150, 82], [280, 80]], r, 0.4)} w={1} />
      {/* kayaya oyulmuş merdiven ve tırmanan figürler */}
      <Ink d={Array.from({ length: 12 }, (_, i) => wobble([[130 + i * 6, 166 - i * 7], [136 + i * 6, 166 - i * 7], [136 + i * 6, 160 - i * 7]], r, 0.15)).join(" ")} w={0.8} />
      <Person x={140} feet={152} s={0.6} r={r} pose="walk" />
      <Person x={124} feet={166} s={0.6} r={r} pose="walk" hood />
      <Shade d={ash(0, 0, W, 170, 120, r)} o={0.55} w={0.6} />
      {/* yandaki dağlar */}
      <Shade d={wobble([[0, 120], [40, 100], [80, 116], [110, 110]], r, 0.5) + " " + wobble([[320, 112], [360, 96], [W, 110]], r, 0.5)} o={0.6} />
    </>
  );
}

/** Taht salonu: devasa kordan kral bazalt tahtta, başında kalp boşluklu taç; önündeki sunakta zincirli Nare. */
function Taht({ r }: { r: Rng }) {
  const statues = [40, 80, 320, 360].map((x) => wobble([[x - 10, 150], [x - 10, 80], [x - 6, 70], [x + 6, 70], [x + 10, 80], [x + 10, 150]], r, 0.4) + " " + wobble([[x - 6, 70], [x - 2, 64], [x + 4, 66]], r, 0.3));
  return (
    <>
      <Fill d={poly([[0, 0], [W, 0], [W, 170], [0, 170]])} o={0.5} />
      <Erase d={ellipse(200, 0, 120, 30, r)} o={0.4} />
      <Ink d={wobble([[150, 0], [160, 20], [152, 26], [166, 46]], r, 0.3)} w={0.9} o={0.6} />
      <Ink d={statues.join(" ")} w={0.85} o={0.7} />
      <Shade d={hatch(28, 70, 66, 80, r, { gap: 3, angle: 70 }) + " " + hatch(308, 70, 66, 80, r, { gap: 3, angle: 70 })} o={0.35} />
      {/* yedi basamak */}
      <Ink d={Array.from({ length: 7 }, (_, i) => wobble([[130 - i * 6, 150 - i * 0 - (6 - i) * 5], [270 + i * 6, 150 - (6 - i) * 5]], r, 0.3)).join(" ")} w={0.8} o={0.8} />
      {/* taht ve kral */}
      <Mask d={poly([[156, 120], [160, 40], [176, 30], [224, 30], [240, 40], [244, 120]])} />
      <Ink d={strokes([[156, 120], [160, 40], [176, 30], [224, 30], [240, 40], [244, 120]], r, 2, 0.4)} w={1.1} />
      <Fill d={poly([[160, 118], [162, 42], [176, 34], [224, 34], [238, 42], [240, 118]])} dense o={0.55} />
      <Wash cx={200} cy={74} r={34} color={EMBER} o={0.5} />
      <Mask d={poly([[180, 120], [176, 74], [186, 56], [214, 56], [224, 74], [220, 120]])} />
      <Ink d={wobble([[180, 120], [176, 74], [186, 56], [214, 56], [224, 74], [220, 120]], r, 0.5) + " " + circle(200, 46, 10)} w={1.1} />
      <Shade d={rays(200, 84, 18, 4, 22, r)} o={0.5} />
      <Wash cx={196} cy={46} r={3} color={LAMP} o={0.9} />
      <Wash cx={204} cy={46} r={3} color={LAMP} o={0.9} />
      {/* kalp boşluklu taç */}
      <Ink d={ashCrown(200, 30, 28, 6, r, true)} w={0.7} o={0.85} />
      <Erase d={wobble([[200, 14], [196, 8], [192, 10], [192, 14], [200, 22], [208, 14], [208, 10], [204, 8], [200, 14]], r, 0.1)} o={0.8} />
      {/* sunak ve Nare */}
      <Mask d={poly([[150, 158], [250, 158], [246, 140], [154, 140]])} />
      <Ink d={strokes([[150, 158], [154, 140], [246, 140], [250, 158], [150, 158]], r, 2, 0.3)} w={1} />
      <Wash cx={200} cy={134} r={22} color={EMBER} o={0.45} />
      <Ink d={wobble([[170, 138], [228, 134]], r, 0.4) + " " + circle(166, 134, 5) + " " + Array.from({ length: 5 }, (_, i) => ellipse(232 + i * 4, 136 + i, 2, 1.4, r)).join(" ")} w={0.9} />
      <Shade d={rays(200, 136, 10, 4, 14, r, Math.PI, Math.PI * 2)} o={0.5} />
      {/* kapıdaki kahraman */}
      <Person x={60} feet={166} s={1.3} r={r} />
      <Ink d={strokes([[72, 134], [92, 110]], r, 2, 0.2)} w={1.2} />
      <Shade d={ash(0, 0, W, 170, 80, r)} o={0.5} />
    </>
  );
}

/** Veda: sunağın üstünde göğe yükselen beyaz ışık sütunu, içinde silinen bir siluet; önde bir madalyon. */
function Veda({ r }: { r: Rng }) {
  return (
    <>
      <Fill d={poly([[0, 0], [W, 0], [W, 170], [0, 170]])} o={0.45} />
      <Erase d={poly([[170, 0], [230, 0], [250, 140], [150, 140]])} o={0.95} />
      <Erase d={ellipse(200, 120, 90, 50, r)} o={0.7} />
      <Wash cx={200} cy={110} r={60} color={DAWN} o={0.3} />
      <Shade d={rays(200, 110, 30, 30, 160, r)} o={0.25} />
      {/* ışıkta silinen siluet */}
      <Person x={200} feet={138} s={1.6} r={r} o={0.35} />
      <Shade d={ash(170, 30, 60, 100, 60, r)} o={0.4} />
      {/* sunak */}
      <Mask d={poly([[140, 160], [260, 160], [254, 140], [146, 140]])} />
      <Ink d={strokes([[140, 160], [146, 140], [254, 140], [260, 160], [140, 160]], r, 2, 0.3)} w={1} />
      {/* madalyon */}
      <Mask d={ellipse(200, 150, 7, 7, r)} />
      <Ink d={ellipse(200, 150, 7, 7, r) + " " + rays(200, 150, 7, 1, 4, r) + " " + wobble([[193, 148], [180, 146], [170, 150]], r, 0.3)} w={0.9} />
      <Wash cx={200} cy={150} r={8} color={MOON} o={0.5} />
      {/* diz çökmüş kahraman */}
      <Person x={96} feet={164} s={1.4} r={r} pose="kneel" />
      <Person x={330} feet={164} s={1.2} r={r} pose="kneel" />
    </>
  );
}

/** Yedi Taş'ta şafak: tepedeki yedi dikili taş, çemberde el ele binlerce mühürlü, yükselen güneş. */
function Safak({ r }: { r: Rng }) {
  const stones = Array.from({ length: 7 }, (_, i) => {
    const a = Math.PI + (Math.PI * i) / 6;
    const x = 200 + Math.cos(a) * 120;
    const y = 112 + Math.sin(a) * 14 + (i === 0 || i === 6 ? 6 : 0);
    const h = 30 + (i % 3) * 6;
    return { x, y, h };
  });
  const people = Array.from({ length: 60 }, (_, i) => {
    const t = i / 59;
    const x = 30 + t * 340 + r() * 4;
    const y = 140 + Math.sin(t * Math.PI) * 10 + r() * 3;
    return circle(x, y - 9, 2) + " " + wobble([[x - 3, y], [x, y - 7], [x + 3, y]], r, 0.15) + " " + wobble([[x - 4, y - 5], [x + 4, y - 5]], r, 0.15);
  }).join(" ");
  return (
    <>
      <Wash cx={200} cy={110} r={110} color={DAWN} o={0.45} />
      <Wash cx={200} cy={110} r={34} color={LAMP} o={0.55} />
      <Shade d={rays(200, 112, 26, 40, 220, r, Math.PI, Math.PI * 2)} o={0.25} />
      <Ink d={ellipse(200, 114, 30, 30, r, { from: Math.PI, to: Math.PI * 2 })} w={0.8} o={0.6} />
      <Shade d={birds(r, 8, 60, 20, 280, 40, 3.5)} o={0.6} />
      {/* tepe */}
      <Mask d={poly([[0, 130], [100, 118], [200, 114], [300, 118], [W, 130], [W, 170], [0, 170]])} />
      <Ink d={wobble([[0, 130], [100, 118], [200, 114], [300, 118], [W, 130]], r, 0.6)} w={0.9} />
      <Shade d={scribbles(0, 132, W, 36, 40, r, 10)} o={0.25} />
      {/* yedi taş */}
      {stones.map(({ x, y, h }, i) => (
        <g key={i}>
          <Mask d={poly([[x - 7, y], [x - 6, y - h], [x + 1, y - h - 4], [x + 7, y - h + 2], [x + 7, y]])} />
          <Ink d={strokes([[x - 7, y], [x - 6, y - h], [x + 1, y - h - 4], [x + 7, y - h + 2], [x + 7, y]], r, 2, 0.3)} w={1} />
          <Shade d={hatch(x, y - h, 7, h, r, { gap: 2.4, angle: 70 })} o={0.5} />
          <Ink d={rays(x, y - h / 2, 7, 1, 3, r)} w={0.5} o={0.6} />
        </g>
      ))}
      {/* el ele kalabalık */}
      <Ink d={people} w={0.6} o={0.75} />
      {/* ortada iki figür: kahraman ve Nare */}
      <Person x={192} feet={136} s={1.05} r={r} />
      <Person x={210} feet={136} s={0.95} r={r} />
      <Ink d={wobble([[196, 118], [206, 116]], r, 0.2)} w={0.8} />
    </>
  );
}

export const KUL_SCENES = {
  "kul-kadirga": Kadirga,
  "kul-kamp": Kamp,
  "kul-sazkoy": Sazkoy,
  "kul-elvan": Elvan,
  "kul-nine": Nine,
  "kul-manastir": Manastir,
  "kul-anzara": Anzara,
  "kul-fener": Fener,
  "kul-toren": Toren,
  "kul-kale": Kale,
  "kul-taht": Taht,
  "kul-veda": Veda,
  "kul-safak": Safak,
} satisfies Record<string, (p: { r: Rng }) => ReactNode>;
