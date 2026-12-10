// Kurşun kalem eskizleri için saf çizim yardımcıları. Her şey tohumlu (deterministik) üretilir:
// aynı tohum her zaman aynı çizgiyi verir — sunucu/istemci uyumu ve testler için şart.
// Görseller tamamen kodla çizilir; dış görsel ya da telifli içerik kullanılmaz.

export type Pt = readonly [number, number];
export type Rng = () => number;

/** Mulberry32 — küçük, hızlı, tohumlu sözde rastgele üreteç (0 ≤ x < 1). */
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Metinden kararlı 32 bit tohum (FNV-1a). */
export function seedOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const f = (n: number) => (Math.round(n * 10) / 10).toString();

/** Uzun parçaları böler ve her noktayı hafifçe oynatır; uçlar yerinde kalır (birleşimler kopmasın). */
function jitter(points: readonly Pt[], r: Rng, amp: number, step = 14): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const edge = i === 0 && k === 0;
      const dx = edge ? 0 : (r() - 0.5) * 2 * amp;
      const dy = edge ? 0 : (r() - 0.5) * 2 * amp;
      out.push([x1 + (x2 - x1) * t + dx, y1 + (y2 - y1) * t + dy]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** Noktalardan geçen yumuşak, elle çizilmiş görünümlü yol (orta noktalı ikinci derece eğriler). */
export function wobble(points: readonly Pt[], r: Rng, amp = 0.8): string {
  if (points.length < 2) return "";
  const p = jitter(points, r, amp);
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) {
    const mx = (p[i][0] + p[i + 1][0]) / 2;
    const my = (p[i][1] + p[i + 1][1]) / 2;
    d += ` Q${f(p[i][0])} ${f(p[i][1])} ${f(mx)} ${f(my)}`;
  }
  const last = p[p.length - 1];
  return d + ` L${f(last[0])} ${f(last[1])}`;
}

/** Aynı çizgiyi birkaç kez, her seferinde biraz farklı çizer — kalemle üstünden geçme etkisi. */
export function strokes(points: readonly Pt[], r: Rng, passes = 2, amp = 0.8): string {
  return Array.from({ length: passes }, () => wobble(points, r, amp)).join(" ");
}

/** Elips (ya da yay) — başlangıç/bitiş açıları radyan; overshoot ile kalem çizgisi kapanışı taşar. */
export function ellipse(cx: number, cy: number, rx: number, ry: number, r: Rng, opts: { from?: number; to?: number; amp?: number; overshoot?: number } = {}): string {
  const from = opts.from ?? 0;
  const to = (opts.to ?? Math.PI * 2) + (opts.overshoot ?? (opts.to === undefined ? 0.35 : 0));
  const n = Math.max(6, Math.ceil((Math.abs(to - from) * Math.max(rx, ry)) / 6));
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const a = from + ((to - from) * i) / n;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return wobble(pts, r, opts.amp ?? 0.6);
}

/** Dikdörtgen bölgeyi verilen açıda paralel taramayla doldurur (gölge). Çizgiler bölgeye kırpılır. */
export function hatch(x: number, y: number, w: number, h: number, r: Rng, opts: { gap?: number; angle?: number; amp?: number } = {}): string {
  const gap = opts.gap ?? 3;
  const ang = ((opts.angle ?? 45) * Math.PI) / 180;
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  // tarama yönüne dik eksende bölgenin izdüşümü
  const nx = -dy;
  const ny = dx;
  const corners: Pt[] = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]];
  const proj = corners.map(([px, py]) => px * nx + py * ny);
  const lo = Math.min(...proj);
  const hi = Math.max(...proj);
  const parts: string[] = [];
  for (let s = lo + gap / 2; s < hi; s += gap) {
    const seg = clipLine(s * nx, s * ny, dx, dy, x, y, w, h);
    if (seg) parts.push(wobble(seg, r, opts.amp ?? 0.35));
  }
  return parts.join(" ");
}

/** p + t·d doğrusunu dikdörtgene kırpar (Liang–Barsky). */
function clipLine(px: number, py: number, dx: number, dy: number, x: number, y: number, w: number, h: number): [Pt, Pt] | null {
  let t0 = -1e6;
  let t1 = 1e6;
  const edges: [number, number][] = [[-dx, px - x], [dx, x + w - px], [-dy, py - y], [dy, y + h - py]];
  for (const [p, q] of edges) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return null;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
  }
  if (t0 > t1) return null;
  return [[px + dx * t0, py + dy * t0], [px + dx * t1, py + dy * t1]];
}

/* ───────────── Sahne parçaları ───────────── */

/** Çam ağacı silueti: dişli kenarlı katmanlar (tepeden tabana) + kısa gövde. */
export function pine(x: number, base: number, h: number, r: Rng, tiers = 4): string {
  const w = h * 0.42;
  const top: Pt = [x, base - h];
  const foot = base - h * 0.14;
  const side = (dir: 1 | -1): Pt[] => {
    const pts: Pt[] = [top];
    for (let i = 1; i <= tiers; i++) {
      const t = i / tiers;
      const yy = base - h + (foot - (base - h)) * t;
      const half = (w / 2) * (0.3 + 0.7 * t);
      pts.push([x + dir * half, yy]);
      if (i < tiers) pts.push([x + dir * half * 0.5, yy - h * 0.02]);
    }
    return pts;
  };
  const half = w / 2;
  return [wobble(side(-1), r, 0.5), wobble(side(1), r, 0.5), wobble([[x - half * 0.95, foot], [x + half * 0.95, foot]], r, 0.4), wobble([[x, foot], [x, base]], r, 0.3)].join(" ");
}

/** Ağaç gövdesi: iki yan çizgi + birkaç kabuk izi. */
export function trunk(x: number, top: number, bottom: number, w: number, r: Rng): string {
  const parts = [wobble([[x - w / 2, top], [x - w / 2 - 1, bottom]], r, 0.7), wobble([[x + w / 2, top], [x + w / 2 + 1.5, bottom]], r, 0.7)];
  const marks = Math.floor((bottom - top) / 18);
  for (let i = 0; i < marks; i++) {
    const yy = top + 8 + r() * (bottom - top - 16);
    const xx = x - w / 4 + r() * (w / 2);
    parts.push(wobble([[xx, yy], [xx + (r() - 0.5) * 2, yy + 5 + r() * 5]], r, 0.3));
  }
  return parts.join(" ");
}

export type Pose = "stand" | "walk" | "kneel";

/** Pelerinli figürün dış hattı (arkasını kâğıtla örtmek için). s = ölçek (boy ≈ 40·s). */
export function figureOutline(x: number, feet: number, s: number, pose: Pose = "stand"): Pt[] {
  const head = feet - 35 * s;
  const sh = head + 7 * s;
  if (pose === "kneel") {
    const hem = feet - 1 * s;
    return [[x - 4 * s, head - 4 * s], [x + 4 * s, head - 4 * s], [x + 6 * s, sh], [x + 10 * s, hem], [x - 10 * s, hem], [x - 6 * s, sh]];
  }
  const hem = feet - 9 * s;
  const lean = pose === "walk" ? 2 * s : 0;
  return [[x - 4 * s + lean, head - 4 * s], [x + 4 * s + lean, head - 4 * s], [x + 6 * s + lean, sh], [x + 9 * s, hem], [x + 3 * s, feet], [x - 3 * s, feet], [x - 9 * s, hem], [x - 6 * s + lean, sh]];
}

/** Pelerinli figür eskizi: kafa (kukuletalı olabilir), omuzdan dökülen pelerin, kıvrımlar ve bacaklar. */
export function figure(x: number, feet: number, s: number, r: Rng, pose: Pose = "stand", hood = false): string {
  const lean = pose === "walk" ? 2 * s : 0;
  const head = feet - 35 * s + (pose === "kneel" ? 10 * s : 0);
  const sh = head + 7 * s;
  const parts: string[] = [];
  if (hood) parts.push(wobble([[x - 4.5 * s + lean, sh], [x - 4.5 * s + lean, head - 1 * s], [x + lean, head - 6 * s], [x + 4.5 * s + lean, head - 1 * s], [x + 4.5 * s + lean, sh]], r, 0.3));
  else parts.push(ellipse(x + lean, head, 3.4 * s, 4 * s, r, { amp: 0.2 }));
  if (pose === "kneel") {
    const hem = feet - 1 * s;
    parts.push(wobble([[x - 4 * s, sh], [x - 7 * s, sh + 6 * s], [x - 10 * s, hem]], r, 0.35), wobble([[x + 4 * s, sh], [x + 7 * s, sh + 6 * s], [x + 10 * s, hem]], r, 0.35));
    parts.push(wobble([[x - 10 * s, hem], [x - 3 * s, hem + 0.6 * s], [x + 10 * s, hem]], r, 0.35));
    parts.push(wobble([[x - 1 * s, sh + 3 * s], [x - 3 * s, hem - 1 * s]], r, 0.3), wobble([[x + 2 * s, sh + 4 * s], [x + 4 * s, hem - 1 * s]], r, 0.3));
    return parts.join(" ");
  }
  const hem = feet - 9 * s;
  parts.push(wobble([[x - 3.5 * s + lean, sh - 1 * s], [x - 6 * s + lean, sh + 1 * s], [x - 8 * s, sh + 12 * s], [x - 9 * s, hem]], r, 0.35));
  parts.push(wobble([[x + 3.5 * s + lean, sh - 1 * s], [x + 6 * s + lean, sh + 1 * s], [x + 8 * s, sh + 12 * s], [x + 9 * s, hem]], r, 0.35));
  parts.push(wobble([[x - 9 * s, hem], [x - 3 * s, hem + 1 * s], [x + 2 * s, hem - 0.5 * s], [x + 9 * s, hem]], r, 0.35));
  // pelerin kıvrımları
  parts.push(wobble([[x - 2 * s + lean, sh + 2 * s], [x - 3.5 * s, hem - 0.5 * s]], r, 0.3), wobble([[x + 2.5 * s + lean, sh + 3 * s], [x + 3 * s, hem]], r, 0.3));
  if (pose === "walk") parts.push(wobble([[x - 2 * s, hem + 0.5 * s], [x - 5 * s, feet]], r, 0.3), wobble([[x + 2 * s, hem], [x + 5 * s, feet - 0.5 * s]], r, 0.3));
  else parts.push(wobble([[x - 2 * s, hem + 0.8 * s], [x - 2.5 * s, feet]], r, 0.3), wobble([[x + 2 * s, hem + 0.5 * s], [x + 2.5 * s, feet]], r, 0.3));
  return parts.join(" ");
}

/** Pelerinin gölgeli yarısı için tarama (ışık soldan). */
export function figureShade(x: number, feet: number, s: number, r: Rng, pose: Pose = "stand"): string {
  const head = feet - 35 * s + (pose === "kneel" ? 10 * s : 0);
  const sh = head + 7 * s;
  const hem = pose === "kneel" ? feet - 1 * s : feet - 9 * s;
  const lines: string[] = [];
  for (let yy = sh + 2 * s; yy < hem - 1; yy += 2.2) {
    const t = (yy - sh) / (hem - sh);
    const right = x + (6 + 3 * t) * s;
    lines.push(wobble([[x + 2 * s, yy + 1], [right - 0.8, yy - 1]], r, 0.15));
  }
  return lines.join(" ");
}

/** Kırma çatılı ev: gövde, çatı, kapı ve pencere (pencere konumu döndürülür: ışık için). */
export function house(x: number, base: number, w: number, h: number, r: Rng): { d: string; window: Pt } {
  const roofH = h * 0.7;
  const top = base - h;
  const parts = [
    strokes([[x, base], [x, top], [x + w, top], [x + w, base]], r, 1, 0.6),
    strokes([[x - w * 0.1, top + 1], [x + w / 2, top - roofH], [x + w * 1.1, top + 1]], r, 2, 0.6),
    wobble([[x + w * 0.62, base], [x + w * 0.62, base - h * 0.55], [x + w * 0.82, base - h * 0.55], [x + w * 0.82, base]], r, 0.4),
  ];
  const wx = x + w * 0.18;
  const wy = top + h * 0.28;
  const ww = w * 0.26;
  const wh = h * 0.28;
  parts.push(wobble([[wx, wy], [wx + ww, wy], [wx + ww, wy + wh], [wx, wy + wh], [wx, wy]], r, 0.3));
  parts.push(wobble([[wx + ww / 2, wy], [wx + ww / 2, wy + wh]], r, 0.2));
  return { d: parts.join(" "), window: [wx + ww / 2, wy + wh / 2] };
}

/** Değirmen çarkı: iki çember, parmaklar ve kanatlar. */
export function wheel(cx: number, cy: number, rad: number, r: Rng, spokes = 8): string {
  const parts = [ellipse(cx, cy, rad, rad, r, { amp: 0.5 }), ellipse(cx, cy, rad * 0.78, rad * 0.78, r, { amp: 0.4 }), ellipse(cx, cy, rad * 0.12, rad * 0.12, r, { amp: 0.2 })];
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2 + 0.2;
    parts.push(wobble([[cx + Math.cos(a) * rad * 0.12, cy + Math.sin(a) * rad * 0.12], [cx + Math.cos(a) * rad * 0.78, cy + Math.sin(a) * rad * 0.78]], r, 0.3));
    const pa = a + Math.PI / spokes;
    const ox = Math.cos(pa);
    const oy = Math.sin(pa);
    parts.push(wobble([[cx + ox * rad * 0.78, cy + oy * rad * 0.78], [cx + ox * rad * 1.12, cy + oy * rad * 1.12]], r, 0.3));
  }
  return parts.join(" ");
}

/** Yatay gökyüzü / zemin dokusu için seyrek kısa çizgiler. */
export function scribbles(x: number, y: number, w: number, h: number, count: number, r: Rng, len = 14): string {
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const sx = x + r() * w;
    const sy = y + r() * h;
    const l = len * (0.5 + r());
    parts.push(wobble([[sx, sy], [sx + l, sy + (r() - 0.5) * 1.5]], r, 0.3));
  }
  return parts.join(" ");
}
