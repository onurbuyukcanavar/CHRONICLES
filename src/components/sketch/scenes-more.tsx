"use client";
// İkinci derece vurucu sahneler, genel sahneler ve son ekranları için eskizler (400×170, özgün ve telifsiz).
import type { ReactNode } from "react";
import { ellipse, hatch, house, pine, scribbles, strokes, trunk, wobble, type Pt, type Rng } from "@/lib/sketch";
import type { SceneSketchKey } from "@/content/sketches";
import { Erase, Fill, Ink, Mask, Shade, Wash } from "./SketchFrame";
import { DAWN, LAMP, MOON, Person, birds, circle, poly, sack } from "./parts";

const W = 400;

/** Ambar: un çuvalları arasında bağlı kahraman ve Leyla, yüksek pencereden ay ışığı. */
function Esir({ r }: { r: Rng }) {
  const planks = Array.from({ length: 30 }, (_, i) => wobble([[i * 14 + r() * 2, 0], [i * 14 + r() * 2, 132]], r, 0.4)).join(" ");
  const sacksL = [sack(44, 150, 46, 30, r), sack(92, 152, 40, 26, r), sack(64, 124, 40, 24, r)];
  const sacksR = [sack(326, 152, 44, 28, r), sack(372, 150, 42, 32, r), sack(350, 124, 38, 22, r)];
  return (
    <>
      <Fill d={poly([[0, 0], [W, 0], [W, 132], [0, 132]])} o={0.55} />
      <Shade d={planks} o={0.5} w={0.6} />
      {/* çatı kirişi ve dikmeler */}
      <Mask d={poly([[0, 14], [W, 10], [W, 24], [0, 28]])} />
      <Ink d={strokes([[0, 14], [W, 10]], r, 2, 0.4) + " " + strokes([[0, 28], [W, 24]], r, 2, 0.4)} w={1} />
      <Shade d={hatch(0, 14, W, 13, r, { gap: 3, angle: 70 })} o={0.4} />
      {/* yüksek pencere ve ay ışığı huzmesi */}
      <Mask d={poly([[188, 34], [222, 34], [222, 58], [188, 58]])} />
      <Ink d={strokes([[188, 34], [222, 34], [222, 58], [188, 58], [188, 34]], r, 1, 0.3) + " " + wobble([[205, 34], [205, 58]], r, 0.2) + " " + wobble([[188, 46], [222, 46]], r, 0.2)} w={0.9} />
      <Erase d={poly([[190, 58], [220, 58], [244, 160], [166, 160]])} o={0.45} />
      <Wash cx={206} cy={132} r={34} color={MOON} o={0.3} />
      <Ink d={wobble([[0, 132], [W, 134]], r, 0.6)} w={0.9} o={0.7} />
      <Shade d={scribbles(0, 136, W, 30, 40, r, 8)} o={0.25} />
      {[...sacksL, ...sacksR].map((s, i) => (
        <g key={i}>
          <Mask d={s.shape} />
          <Ink d={s.d} w={0.95} />
        </g>
      ))}
      <Shade d={hatch(20, 120, 100, 34, r, { gap: 2.6, angle: 50 }) + " " + hatch(305, 120, 95, 34, r, { gap: 2.6, angle: 50 })} o={0.35} />
      {/* bağlı kahraman ve Leyla */}
      <Person x={182} feet={160} s={1.3} r={r} pose="kneel" hood />
      <Person x={232} feet={160} s={0.85} r={r} pose="kneel" />
      <Ink d={wobble([[172, 124], [182, 128], [192, 124]], r, 0.2) + " " + wobble([[174, 129], [190, 129]], r, 0.2) + " " + wobble([[192, 127], [212, 140], [232, 150], [262, 160]], r, 0.5)} w={0.9} />
      {/* asılı fener (sönük) */}
      <Ink d={wobble([[120, 28], [120, 46]], r, 0.1) + " " + strokes([[114, 46], [126, 46], [124, 60], [116, 60], [114, 46]], r, 1, 0.2)} w={0.8} />
    </>
  );
}

/** Mezar basamakları: yandan görünen, karanlık bir kemere inen dar merdiven; duvarda mezar nişleri. */
function Mahzen({ r }: { r: Rng }) {
  const stepW = 26;
  const stepH = 9.5;
  const top: Pt = [14, 66];
  const zig: Pt[] = [[0, top[1]]];
  for (let i = 0; i < 11; i++) {
    const x = top[0] + i * stepW;
    const y = top[1] + i * stepH;
    zig.push([x, y], [x, y + stepH]);
  }
  const end: Pt = [top[0] + 11 * stepW, top[1] + 11 * stepH];
  zig.push(end);
  const bricks: string[] = [];
  for (let y = 8; y < 150; y += 10) {
    const off = (y / 10) % 2 ? 0 : 14;
    for (let x = -off; x < 300; x += 28) bricks.push(wobble([[x, y], [x + 24, y]], r, 0.25), wobble([[x + 26, y], [x + 26, y + 9]], r, 0.15));
  }
  const niche = (x: number, yy: number, w: number, h: number) => `M${x} ${yy + h} L${x} ${yy + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w} ${yy + w / 2} L${x + w} ${yy + h} Z`;
  const raised = 6;
  const rx0 = top[0] + raised * stepW;
  const ry0 = top[1] + raised * stepH;
  return (
    <>
      <Fill d={poly([[0, 0], [W, 0], [W, 170], [0, 170]])} o={0.2} />
      <Shade d={bricks.join(" ")} o={0.35} w={0.5} />
      {/* nişler, birinde kafatası */}
      {[[40, 14, 26, 34], [112, 24, 22, 30], [184, 34, 26, 34]].map(([x, yy, w, h], i) => (
        <g key={i}>
          <Mask d={niche(x, yy, w, h)} />
          <Fill d={niche(x + 2, yy + 2, w - 4, h - 2)} dense o={0.85} />
          <Ink d={ellipse(x + w / 2, yy + w / 2, w / 2, w / 2, r, { from: Math.PI, to: Math.PI * 2 }) + " " + wobble([[x, yy + w / 2], [x, yy + h]], r, 0.2) + " " + wobble([[x + w, yy + w / 2], [x + w, yy + h]], r, 0.2) + " " + wobble([[x - 3, yy + h], [x + w + 3, yy + h]], r, 0.2)} w={0.85} />
        </g>
      ))}
      <Mask d={circle(197, 60, 6)} />
      <Ink d={ellipse(197, 60, 6, 6.5, r) + " " + wobble([[193, 66], [201, 66]], r, 0.1)} w={0.7} />
      <circle cx={195} cy={59} r={1.3} fill="#2b241c" />
      <circle cx={199.5} cy={59} r={1.3} fill="#2b241c" />
      {/* aşağıdaki kemer: karanlık ve ilahinin titrek ışığı */}
      <Mask d={`M300 170 L300 92 A44 44 0 0 1 388 92 L388 170 Z`} />
      <Fill d={`M304 170 L304 94 A40 40 0 0 1 384 94 L384 170 Z`} dense o={0.95} />
      <Fill d={`M304 170 L304 94 A40 40 0 0 1 384 94 L384 170 Z`} o={0.6} />
      <Ink d={ellipse(344, 92, 44, 44, r, { from: Math.PI, to: Math.PI * 2 }) + " " + wobble([[300, 92], [300, 170]], r, 0.3) + " " + wobble([[388, 92], [388, 170]], r, 0.3)} w={1.2} />
      <Wash cx={344} cy={150} r={26} color={LAMP} o={0.5} />
      {/* basamaklar ve altındaki taş kütle */}
      <Mask d={poly([...zig, [end[0], 170], [0, 170]])} />
      <Fill d={poly([...zig, [end[0], 170], [0, 170]])} o={0.5} />
      <Ink d={wobble(zig, r, 0.3)} w={1.1} />
      <Shade d={Array.from({ length: 11 }, (_, i) => { const x = top[0] + i * stepW; const y = top[1] + i * stepH; return wobble([[x + 3, y + 2], [x + stepW - 3, y + 2]], r, 0.2); }).join(" ")} o={0.4} />
      {/* ötekilerden yüksek duran taş */}
      <Mask d={poly([[rx0 + 5, ry0], [rx0 + 5, ry0 - 3.5], [rx0 + 21, ry0 - 3.5], [rx0 + 21, ry0]])} />
      <Ink d={strokes([[rx0 + 5, ry0], [rx0 + 5, ry0 - 3.5], [rx0 + 21, ry0 - 3.5], [rx0 + 21, ry0]], r, 2, 0.15)} w={1} />
      <Wash cx={rx0 + 13} cy={ry0 - 2} r={7} color="#b8a23a" o={0.35} />
      {/* meşaleli kahraman basamakların başında */}
      <Person x={top[0] + 1.5 * stepW} feet={top[1] + 2 * stepH} s={1.05} r={r} pose="walk" hood />
      <Ink d={wobble([[top[0] + 1.5 * stepW + 8, top[1] - 12], [top[0] + 1.5 * stepW + 18, top[1] - 34]], r, 0.2) + " " + wobble([[top[0] + 1.5 * stepW + 18, top[1] - 34], [top[0] + 1.5 * stepW + 14, top[1] - 42], [top[0] + 1.5 * stepW + 19, top[1] - 52], [top[0] + 1.5 * stepW + 23, top[1] - 42], [top[0] + 1.5 * stepW + 20, top[1] - 34]], r, 0.2)} w={0.85} />
      <Wash cx={top[0] + 1.5 * stepW + 19} cy={top[1] - 42} r={30} color={LAMP} o={0.55} />
    </>
  );
}

/** Köy meydanında vedalaşma: süslü ipler, toplanan köylüler, kese uzatan muhtar. */
function Veda({ r }: { r: Rng }) {
  const houses = [house(10, 118, 60, 40, r), house(84, 112, 46, 32, r), house(276, 112, 48, 32, r), house(338, 118, 58, 42, r)];
  const flags: string[] = [];
  const line: Pt[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const x = 66 + t * 278;
    const yy = 66 + Math.sin(t * Math.PI) * 22;
    line.push([x, yy]);
    if (i % 2 === 1) flags.push(wobble([[x - 4, yy], [x, yy + 8], [x + 4, yy]], r, 0.1));
  }
  const crowd: [number, number, number, boolean][] = [[60, 154, 0.7, false], [80, 156, 0.75, true], [104, 155, 0.55, false], [300, 156, 0.75, false], [322, 154, 0.7, true], [346, 156, 0.8, false], [124, 150, 0.6, false], [280, 150, 0.6, true]];
  return (
    <>
      <Wash cx={200} cy={20} r={48} color={DAWN} o={0.28} />
      <Shade d={scribbles(0, 0, W, 26, 30, r, 26)} o={0.18} />
      {houses.map((h, i) => <Ink key={i} d={h.d} w={0.95} o={0.85} />)}
      <Fill d={poly([[8, 80], [40, 52], [72, 80]])} o={0.35} />
      <Fill d={poly([[336, 78], [367, 50], [398, 78]])} o={0.4} />
      <Ink d={wobble(line, r, 0.3)} w={0.6} />
      <Fill d={flags.join(" ")} o={0.5} />
      <Ink d={flags.join(" ")} w={0.6} />
      <Ink d={wobble([[0, 150], [W, 152]], r, 0.8)} w={0.8} o={0.55} />
      <Shade d={scribbles(0, 152, W, 16, 30, r, 8)} o={0.3} />
      {crowd.map(([x, f, s, h], i) => <Person key={i} x={x} feet={f} s={s} r={r} hood={h} o={0.75} />)}
      {/* muhtar, kahraman, Davut'un ailesi */}
      <Person x={232} feet={158} s={0.95} r={r} />
      <Person x={176} feet={158} s={1} r={r} hood />
      <Person x={148} feet={158} s={0.9} r={r} />
      <Person x={160} feet={159} s={0.55} r={r} />
      {/* uzatılan kese */}
      <Mask d={circle(204, 124, 5)} />
      <Ink d={ellipse(204, 125, 5, 5.5, r) + " " + wobble([[201, 120], [204, 118], [207, 120]], r, 0.1) + " " + wobble([[209, 124], [222, 128]], r, 0.2) + " " + wobble([[199, 124], [186, 127]], r, 0.2)} w={0.8} />
      <Wash cx={204} cy={125} r={6} color="#c9a24a" o={0.55} />
      {/* havaya kalkan el (çocuk) */}
      <Ink d={wobble([[104, 136], [98, 124], [96, 118]], r, 0.2)} w={0.7} />
      <Shade d={birds(r, 3, 150, 14, 90, 18)} o={0.6} w={0.6} />
    </>
  );
}

/** Hanın ocak başı: tezgâh, fıçılar, asılı fener, masada iki yolcu. */
function Han({ r }: { r: Rng }) {
  const beams = [70, 170, 270, 370].map((x) => wobble([[x, 0], [x, 120]], r, 0.3)).join(" ");
  return (
    <>
      <Fill d={poly([[0, 0], [W, 0], [W, 120], [0, 120]])} o={0.25} />
      <Shade d={hatch(0, 0, W, 120, r, { gap: 5, angle: 90 })} o={0.2} />
      <Ink d={beams + " " + strokes([[0, 22], [W, 20]], r, 2, 0.4)} w={1} o={0.8} />
      {/* ocak ve ateş */}
      <Mask d={poly([[18, 120], [18, 46], [110, 46], [110, 120]])} />
      <Ink d={strokes([[18, 120], [18, 46], [110, 46], [110, 120]], r, 2, 0.4) + " " + wobble([[12, 46], [116, 46]], r, 0.3)} w={1.1} />
      <Fill d={`M36 120 L36 82 A28 26 0 0 1 92 82 L92 120 Z`} dense o={0.85} />
      <Ink d={wobble([[50, 118], [56, 100], [62, 108], [66, 92], [72, 106], [78, 98], [80, 118]], r, 0.3)} w={0.9} />
      <Wash cx={64} cy={104} r={26} color={LAMP} o={0.85} />
      <Shade d={Array.from({ length: 14 }, (_, i) => wobble([[22 + i * 6, 56], [24 + i * 6, 62]], r, 0.1)).join(" ")} o={0.5} />
      <Ink d={wobble([[0, 120], [W, 122]], r, 0.5)} w={0.9} o={0.7} />
      <Shade d={hatch(0, 122, W, 48, r, { gap: 8, angle: 3 })} o={0.3} />
      {/* tezgâh ve fıçılar */}
      <Mask d={poly([[270, 150], [270, 112], [400, 112], [400, 150]])} />
      <Ink d={strokes([[270, 150], [270, 112], [400, 112]], r, 2, 0.4) + " " + wobble([[266, 112], [400, 110]], r, 0.3)} w={1} />
      <Fill d={poly([[272, 116], [400, 116], [400, 150], [272, 150]])} o={0.35} />
      {[[300, 62], [336, 62], [372, 62]].map(([x, yy], i) => (
        <g key={i}>
          <Mask d={circle(x, yy, 15)} />
          <Ink d={ellipse(x, yy, 15, 15, r) + " " + ellipse(x, yy, 6, 6, r) + " " + wobble([[x - 15, yy + 15], [x + 15, yy + 15]], r, 0.2)} w={0.9} />
        </g>
      ))}
      {/* asılı fener */}
      <Ink d={wobble([[200, 22], [200, 40]], r, 0.1) + " " + strokes([[194, 40], [206, 40], [204, 54], [196, 54], [194, 40]], r, 1, 0.2)} w={0.8} />
      <Wash cx={200} cy={48} r={18} color={LAMP} o={0.6} />
      {/* masa, kupalar ve iki yolcu */}
      <Person x={152} feet={160} s={0.85} r={r} pose="kneel" hood />
      <Person x={234} feet={160} s={0.85} r={r} pose="kneel" />
      <Mask d={poly([[160, 142], [228, 142], [228, 148], [160, 148]])} />
      <Ink d={strokes([[160, 142], [228, 142]], r, 2, 0.3) + " " + wobble([[168, 148], [166, 168]], r, 0.2) + " " + wobble([[220, 148], [222, 168]], r, 0.2)} w={1} />
      <Ink d={strokes([[180, 142], [180, 132], [188, 132], [188, 142]], r, 1, 0.1) + " " + strokes([[202, 142], [202, 133], [209, 133], [209, 142]], r, 1, 0.1)} w={0.7} />
    </>
  );
}

/** Gece kampı: ateş, iki yolcu, çadır, çam siluetleri ve yıldızlar. */
function Kamp({ r }: { r: Rng }) {
  const pines = Array.from({ length: 16 }, (_, i) => pine(i * 26 + r() * 10, 112, 36 + r() * 30, r, 3)).join(" ");
  return (
    <>
      <Shade d={hatch(0, 0, W, 112, r, { gap: 3.4, angle: 25 })} o={0.35} />
      <g>{Array.from({ length: 26 }, (_, i) => <circle key={i} cx={r() * W} cy={r() * 60} r={0.5 + r() * 0.6} fill="#f7f0de" />)}</g>
      <Ink d={pines} w={0.8} o={0.8} />
      <Fill d={poly([[0, 112], [0, 80], [W, 76], [W, 112]])} o={0.4} />
      <Mask d={poly([[0, 112], [W, 112], [W, 170], [0, 170]])} />
      <Ink d={wobble([[0, 112], [W, 114]], r, 0.6)} w={0.8} o={0.6} />
      <Shade d={scribbles(0, 120, W, 46, 34, r, 8)} o={0.25} />
      {/* çadır */}
      <Mask d={poly([[276, 152], [318, 96], [362, 152]])} />
      <Ink d={strokes([[276, 152], [318, 96], [362, 152], [276, 152]], r, 2, 0.4) + " " + wobble([[318, 96], [320, 152]], r, 0.2)} w={1} />
      <Fill d={poly([[318, 98], [360, 151], [320, 151]])} o={0.45} />
      {/* ateş */}
      <Wash cx={200} cy={140} r={40} color={LAMP} o={0.55} />
      <Ink d={wobble([[184, 152], [216, 144]], r, 0.2) + " " + wobble([[186, 144], [214, 152]], r, 0.2)} w={1.2} />
      <Ink d={wobble([[190, 146], [194, 130], [199, 138], [202, 120], [206, 136], [210, 128], [211, 146]], r, 0.3)} w={0.9} />
      <Shade d={Array.from({ length: 6 }, () => { const x = 194 + r() * 14; const yy = 100 + r() * 16; return wobble([[x, yy], [x + 0.6, yy - 1.2]], r, 0.05); }).join(" ")} o={0.6} w={0.8} />
      <Person x={150} feet={156} s={0.85} r={r} pose="kneel" hood />
      <Person x={250} feet={156} s={0.82} r={r} pose="kneel" />
    </>
  );
}

/** Mağaranın ağzı: kayalık yamaç, sarkıt dişleri, meşaleli yolcu. */
function Magara({ r }: { r: Rng }) {
  const rocks: string[] = [];
  for (let i = 0; i < 18; i++) {
    const x = r() * W;
    const yy = 10 + r() * 90;
    if (x > 120 && x < 290 && yy > 40) continue;
    rocks.push(wobble([[x, yy], [x + 10 + r() * 14, yy - 4 - r() * 6], [x + 22 + r() * 10, yy + r() * 4]], r, 0.4));
  }
  const teeth = Array.from({ length: 9 }, (_, i) => { const x = 142 + i * 15; const h = 6 + r() * 12; return wobble([[x, 58 + Math.abs(i - 4) * 2], [x + 4, 58 + h], [x + 8, 58 + Math.abs(i - 4) * 2]], r, 0.15); }).join(" ");
  return (
    <>
      <Fill d={poly([[0, 0], [W, 0], [W, 140], [0, 140]])} o={0.3} />
      <Shade d={rocks.join(" ")} o={0.55} w={0.7} />
      <Ink d={wobble([[0, 40], [60, 26], [130, 44], [200, 20], [280, 40], [340, 24], [400, 36]], r, 0.8)} w={0.9} o={0.7} />
      {/* ağız */}
      <Mask d={`M120 150 L124 90 Q140 44 206 40 Q270 44 286 92 L292 150 Z`} />
      <Fill d={`M128 150 L130 92 Q146 52 206 48 Q264 52 280 94 L284 150 Z`} dense o={0.92} />
      <Ink d={wobble([[120, 150], [124, 90], [140, 58], [170, 44], [206, 40], [244, 44], [272, 60], [286, 92], [292, 150]], r, 0.6)} w={1.3} />
      <Ink d={teeth} w={0.8} />
      <Ink d={wobble([[0, 150], [120, 148], [292, 150], [W, 146]], r, 0.6)} w={0.9} o={0.7} />
      <Shade d={scribbles(0, 152, W, 16, 26, r, 10)} o={0.35} />
      {/* meşaleli yolcu */}
      <Person x={326} feet={156} s={0.95} r={r} hood />
      <Ink d={wobble([[318, 132], [306, 112]], r, 0.2) + " " + wobble([[306, 112], [302, 104], [306, 94], [310, 104], [308, 112]], r, 0.2)} w={0.8} />
      <Wash cx={306} cy={104} r={20} color={LAMP} o={0.6} />
      <Shade d={birds(r, 3, 160, 70, 80, 30, 2.5)} o={0.5} w={0.5} />
    </>
  );
}

/** İyi son: tepede kılıcını kaldıran kahraman, arkada doğan güneş. */
function SonZafer({ r }: { r: Rng }) {
  const rays = Array.from({ length: 19 }, (_, i) => { const a = Math.PI + 0.1 + (i / 18) * (Math.PI - 0.2); return wobble([[200 + Math.cos(a) * 52, 110 + Math.sin(a) * 52], [200 + Math.cos(a) * (90 + r() * 70), 110 + Math.sin(a) * (90 + r() * 70)]], r, 0.3); }).join(" ");
  return (
    <>
      <Wash cx={200} cy={110} r={90} color={DAWN} o={0.5} />
      <Shade d={rays} o={0.4} />
      <Mask d={`M154 110 A46 46 0 0 1 246 110 Z`} />
      <Ink d={ellipse(200, 110, 46, 46, r, { from: Math.PI, to: Math.PI * 2 })} w={1} o={0.7} />
      <Mask d={poly([[0, 118], [120, 108], [200, 92], [280, 108], [W, 118], [W, 170], [0, 170]])} />
      <Ink d={wobble([[0, 118], [120, 108], [170, 96], [200, 92], [230, 96], [280, 108], [W, 118]], r, 0.6)} w={1} />
      <Shade d={hatch(0, 110, W, 60, r, { gap: 4, angle: 12 })} o={0.3} />
      <Ink d={wobble([[0, 140], [140, 132], [260, 138], [W, 130]], r, 0.8)} w={0.7} o={0.45} />
      <Person x={200} feet={94} s={1.05} r={r} />
      <Ink d={strokes([[208, 56], [214, 22]], r, 2, 0.2) + " " + wobble([[204, 58], [214, 60]], r, 0.1)} w={1.2} />
      <Ink d={wobble([[196, 64], [184, 40], [170, 44], [182, 70]], r, 0.4)} w={0.8} o={0.7} />
      <Shade d={birds(r, 5, 60, 20, 280, 40)} o={0.6} w={0.7} />
    </>
  );
}

/** Belirsiz son: sise doğru uzanan orman yolu, uzaklaşan küçük bir yolcu. */
function SonKacis({ r }: { r: Rng }) {
  const pinesL = Array.from({ length: 9 }, (_, i) => pine(4 + i * 17, 140 - i * 5, 110 - i * 9, r, 4)).join(" ");
  const pinesR = Array.from({ length: 9 }, (_, i) => pine(W - 4 - i * 17, 140 - i * 5, 110 - i * 9, r, 4)).join(" ");
  return (
    <>
      <Wash cx={200} cy={80} r={50} color={DAWN} o={0.22} />
      <Ink d={pinesL + " " + pinesR} w={0.85} o={0.8} />
      <Fill d={poly([[0, 150], [0, 30], [150, 90], [150, 100]])} o={0.3} />
      <Fill d={poly([[W, 150], [W, 30], [250, 90], [250, 100]])} o={0.35} />
      <Erase d={poly([[0, 84], [W, 80], [W, 110], [0, 114]])} o={0.7} />
      <Erase d={poly([[120, 60], [280, 60], [280, 100], [120, 100]])} o={0.6} />
      {/* yol */}
      <Mask d={poly([[90, 170], [190, 98], [210, 98], [310, 170]])} />
      <Ink d={wobble([[90, 170], [150, 130], [190, 98]], r, 0.6) + " " + wobble([[310, 170], [250, 130], [210, 98]], r, 0.6)} w={0.9} o={0.7} />
      <Shade d={Array.from({ length: 16 }, (_, i) => { const t = i / 16; const yy = 170 - t * 70; const w = 110 * (1 - t); return wobble([[200 - w * 0.6 + r() * w * 0.4, yy], [200 - w * 0.3 + r() * w * 0.6, yy - 1]], r, 0.2); }).join(" ")} o={0.4} />
      <Person x={202} feet={114} s={0.38} r={r} pose="walk" hood />
      <Shade d={birds(r, 2, 170, 40, 60, 10, 2)} o={0.5} w={0.5} />
    </>
  );
}

/** Kötü son: toprağa saplanmış kılıç, üstünde pelerin; kurumuş ağaç ve kargalar. */
function SonYenilgi({ r }: { r: Rng }) {
  const branch = (x: number, yy: number, a: number, len: number, depth: number): string => {
    const x2 = x + Math.cos(a) * len;
    const y2 = yy + Math.sin(a) * len;
    const me = wobble([[x, yy], [x2, y2]], r, 0.3);
    if (depth === 0) return me;
    return me + " " + branch(x2, y2, a - 0.45 - r() * 0.2, len * 0.68, depth - 1) + " " + branch(x2, y2, a + 0.4 + r() * 0.2, len * 0.62, depth - 1);
  };
  return (
    <>
      <Shade d={hatch(0, 0, W, 120, r, { gap: 3, angle: 15 }) + " " + hatch(0, 0, W, 70, r, { gap: 3.4, angle: -20 })} o={0.32} />
      <Mask d={poly([[0, 128], [W, 122], [W, 170], [0, 170]])} />
      <Ink d={wobble([[0, 128], [140, 124], [260, 130], [W, 122]], r, 0.7)} w={0.9} o={0.7} />
      <Shade d={scribbles(0, 132, W, 34, 40, r, 9)} o={0.35} />
      {/* kuru ağaç */}
      <Ink d={trunk(330, 40, 126, 10, r) + " " + branch(330, 52, -Math.PI / 2 - 0.3, 30, 3) + " " + branch(330, 60, -Math.PI / 2 + 0.5, 26, 2)} w={0.9} o={0.85} />
      {/* kılıç ve pelerin */}
      <Mask d={poly([[194, 150], [196, 74], [204, 74], [206, 150]])} />
      <Ink d={strokes([[197, 150], [197, 82], [200, 74], [203, 82], [203, 150]], r, 2, 0.2) + " " + strokes([[184, 84], [216, 84]], r, 2, 0.2) + " " + wobble([[200, 84], [200, 66]], r, 0.1) + " " + ellipse(200, 63, 3, 3, r)} w={1.1} />
      <Mask d={poly([[186, 86], [214, 86], [226, 132], [178, 136]])} />
      <Ink d={wobble([[186, 86], [180, 110], [178, 136]], r, 0.4) + " " + wobble([[214, 86], [220, 110], [226, 132]], r, 0.4) + " " + wobble([[178, 136], [190, 130], [202, 138], [214, 130], [226, 132]], r, 0.4)} w={0.95} />
      <Fill d={poly([[204, 88], [214, 88], [224, 130], [204, 134]])} o={0.5} />
      <Shade d={Array.from({ length: 5 }, (_, i) => wobble([[190 + i * 7, 92], [186 + i * 8, 130]], r, 0.3)).join(" ")} o={0.5} />
      <Ink d={wobble([[170, 150], [230, 150]], r, 0.4)} w={0.7} o={0.5} />
      {/* kargalar */}
      <Ink d={wobble([[340, 70], [344, 66], [348, 69], [352, 66], [354, 70]], r, 0.15)} w={0.9} />
      <Shade d={birds(r, 6, 40, 20, 200, 50, 4)} o={0.65} w={0.8} />
      <Wash cx={60} cy={30} r={30} color={MOON} o={0.2} />
    </>
  );
}

export const MORE_SCENES: Record<Exclude<SceneSketchKey, "karacam-koy" | "karacam-kurtlar" | "karacam-degirmen" | "karacam-kript" | "karacam-safak" | `kul-${string}`>, (p: { r: Rng }) => ReactNode> = {
  "karacam-esir": Esir,
  "karacam-mahzen": Mahzen,
  "karacam-veda": Veda,
  "genel-han": Han,
  "genel-kamp": Kamp,
  "genel-magara": Magara,
  "son-zafer": SonZafer,
  "son-kacis": SonKacis,
  "son-yenilgi": SonYenilgi,
};

