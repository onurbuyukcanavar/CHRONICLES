// CHRONICLES simgesini (PNG + ICO) kodla çizer — dış görsel/telifli içerik kullanılmaz.
// Kullanım: node scripts/windows/make-icon.mjs  → src/app/icon.png, scripts/windows/chronicles.ico
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const SS = 4; // kenar yumuşatma için örnekleme
function render(size) {
  const px = new Float64Array(size * size * 4);
  const bg = [21, 16, 12], gold = [212, 175, 98], goldDim = [138, 112, 62], bordo = [122, 42, 51];
  const N = size * SS, c = N / 2, u = N / 256;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x + 0.5 - c, dy = y + 0.5 - c, r = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    // yuvarlatılmış kare zemin
    const q = 128 * u - 18 * u, ax = Math.max(Math.abs(dx) - q, 0), ay = Math.max(Math.abs(dy) - q, 0);
    if (Math.hypot(ax, ay) > 18 * u) continue;
    let col = bg;
    const edge = Math.hypot(ax, ay) > 13 * u || Math.max(Math.abs(dx), Math.abs(dy)) > 123 * u;
    if (edge) col = goldDim;
    if (Math.abs(r - 100 * u) < 4 * u) col = goldDim; // dış halka
    if (r < 92 * u && r > 84 * u) col = bordo; // iç bordo halka
    // "C" yayı: sağda ±50° açıklık
    if (Math.abs(r - 58 * u) < 13 * u && Math.abs(ang) > (50 * Math.PI) / 180) col = gold;
    // tepede elmas
    if (Math.abs(dx) + Math.abs(dy + 100 * u) < 14 * u) col = gold;
    const i = (Math.floor(y / SS) * size + Math.floor(x / SS)) * 4;
    px[i] += col[0]; px[i + 1] += col[1]; px[i + 2] += col[2]; px[i + 3] += 255;
  }
  const out = Buffer.alloc(size * size * 4), k = SS * SS;
  for (let i = 0; i < size * size; i++) {
    const a = px[i * 4 + 3] / k;
    for (let ch = 0; ch < 3; ch++) out[i * 4 + ch] = a ? Math.round(px[i * 4 + ch] / k / (a / 255)) : 0;
    out[i * 4 + 3] = Math.round(a);
  }
  return out;
}
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function png(size) {
  const raw = render(size), rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) { rows[y * (size * 4 + 1)] = 0; raw.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4); }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const cr = Buffer.alloc(4); cr.writeUInt32BE(crc(td)); return Buffer.concat([len, td, cr]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(rows, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
function ico(sizes) {
  const imgs = sizes.map(png), head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let off = head.length;
  sizes.forEach((s, i) => { const e = 6 + 16 * i; head[e] = s >= 256 ? 0 : s; head[e + 1] = s >= 256 ? 0 : s; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(imgs[i].length, e + 8); head.writeUInt32LE(off, e + 12); off += imgs[i].length; });
  return Buffer.concat([head, ...imgs]);
}
writeFileSync("src/app/icon.png", png(256));
writeFileSync("scripts/windows/chronicles.ico", ico([16, 24, 32, 48, 64, 128, 256]));
console.log("simge yazıldı");
