// Draws Augury's icon (a gold eye in a ringed dark disc) and writes it as PNGs for the web app
// and an .ico for the desktop shortcut. Plain pixel maths, so it needs no image tools.
// Run with: node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

const GOLD = [217, 178, 95];
const GOLD_BRIGHT = [246, 223, 160];
const GOLD_DEEP = [140, 106, 43];

/** Inside a lens (almond) of half-width a and half-height b, centred on the origin. */
function inLens(x, y, a, b) {
  if (b <= 0 || a <= 0) return false;
  const r = (a * a + b * b) / (2 * b);
  const d = r - b;
  return x * x + (y - d) * (y - d) <= r * r && x * x + (y + d) * (y + d) <= r * r;
}

/** The colour at one point, with the icon spanning -1..1 on both axes. */
function colour(x, y) {
  const dist = Math.hypot(x, y);
  if (dist > 0.98) return null;
  if (dist > 0.9) return [...GOLD_DEEP, 255];
  if (dist > 0.86) return [...GOLD, 255];
  // ticks around the inside of the ring, like an astrolabe
  const angle = Math.atan2(y, x);
  const tick = Math.abs(((angle / (Math.PI * 2)) * 24) % 1);
  if (dist > 0.78 && dist <= 0.84 && (tick < 0.12 || tick > 0.88)) return [...GOLD_DEEP, 255];
  const shade = 1 - dist * 0.35;
  const bg = [Math.round(28 * shade), Math.round(25 * shade), Math.round(38 * shade), 255];
  if (Math.hypot(x, y) < 0.17) return [...GOLD_BRIGHT, 255];
  if (inLens(x, y, 0.66, 0.36) && !inLens(x, y, 0.66 - 0.1, 0.36 - 0.085)) return [...GOLD, 255];
  return bg;
}

function render(size) {
  const px = Buffer.alloc(size * size * 4);
  const n = 4;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < n; sy++) {
        for (let sx = 0; sx < n; sx++) {
          const x = ((i + (sx + 0.5) / n) / size) * 2 - 1;
          const y = ((j + (sy + 0.5) / n) / size) * 2 - 1;
          const c = colour(x, y);
          if (!c) continue;
          r += c[0] * c[3];
          g += c[1] * c[3];
          b += c[2] * c[3];
          a += c[3];
        }
      }
      const k = (j * size + i) * 4;
      if (a > 0) {
        px[k] = Math.round(r / a);
        px[k + 1] = Math.round(g / a);
        px[k + 2] = Math.round(b / a);
      }
      px[k + 3] = Math.round(a / (n * n));
    }
  }
  return px;
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

export function png(size) {
  const px = render(size);
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let j = 0; j < size; j++) px.copy(rows, j * (size * 4 + 1) + 1, j * size * 4, (j + 1) * size * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** An .ico that holds PNGs, which Windows has read since Vista. */
export function ico(sizes) {
  const images = sizes.map((s) => ({ s, data: png(s) }));
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ s, data }, i) => {
    const e = 6 + i * 16;
    head[e] = s >= 256 ? 0 : s;
    head[e + 1] = s >= 256 ? 0 : s;
    head.writeUInt16LE(1, e + 4);
    head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(data.length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((x) => x.data)]);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const s of [32, 192, 512]) writeFileSync(join(out, `icon-${s}.png`), png(s));
  writeFileSync(join(out, 'augury.ico'), ico([16, 24, 32, 48, 64, 256]));
  console.log('Wrote public/icon-32.png, icon-192.png, icon-512.png and augury.ico');
}
