// Generates LEBGOON VPN's sakura-pink ribbon Windows .ico and Linux .png icons cleanly in pure Node.js.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, "..", "src", "cli", "assets", "lebgoon.ico");

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const hit = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

// Twin-wing sakura ribbon bow (inspired by Natsuki's red hair ribbon)
const LEFT_WING = [
  [0.24, 0.30],
  [0.48, 0.46],
  [0.48, 0.54],
  [0.24, 0.70],
];
const RIGHT_WING = [
  [0.76, 0.30],
  [0.52, 0.46],
  [0.52, 0.54],
  [0.76, 0.70],
];
const CENTER_KNOT = [
  [0.45, 0.42],
  [0.55, 0.42],
  [0.55, 0.58],
  [0.45, 0.58],
];

function renderPixel(x, sy, size) {
  const nx = (x + 0.5) / size;
  const ny = (sy + 0.5) / size;
  const rCorner = size * 0.24;
  const pad = size * 0.04;
  const dx = Math.max(0, Math.abs(x + 0.5 - size / 2) - (size / 2 - pad - rCorner));
  const dy = Math.max(0, Math.abs(sy + 0.5 - size / 2) - (size / 2 - pad - rCorner));
  const dist = Math.hypot(dx, dy) - rCorner;

  let r = 0, g = 0, b = 0, a = 0;
  if (dist <= 0.6) {
    const edgeAlpha = dist <= -0.5 ? 1 : Math.max(0, Math.min(1, 0.5 - dist));
    const grad = Math.max(0, Math.min(1, nx * 0.35 + ny * 0.65));
    // Deep plum-rose glass tile background (#2d0f27 -> #561642)
    r = Math.round(45 + grad * 48);
    g = Math.round(14 + grad * 12);
    b = Math.round(39 + grad * 32);
    a = Math.round(edgeAlpha * 255);

    const ringLimit = -Math.max(1.4, size * 0.03);
    if (dist > ringLimit && size >= 24) {
      r = Math.round(r * 0.45 + 244 * 0.55);
      g = Math.round(g * 0.45 + 114 * 0.55);
      b = Math.round(b * 0.45 + 182 * 0.55);
    }

    let wingHits = 0;
    let knotHits = 0;
    for (let oy = 0.125; oy < 1; oy += 0.25) {
      for (let ox = 0.125; ox < 1; ox += 0.25) {
        const px = (x + ox) / size;
        const py = (sy + oy) / size;
        if (pointInPoly(px, py, CENTER_KNOT)) knotHits++;
        else if (pointInPoly(px, py, LEFT_WING) || pointInPoly(px, py, RIGHT_WING)) wingHits++;
      }
    }

    if (wingHits > 0 || knotHits > 0) {
      const t = Math.min(1, (wingHits + knotHits) / 16);
      const isKnot = knotHits >= wingHits;
      const br = isKnot ? 255 : Math.round(251 - grad * 20);
      const bg = isKnot ? 241 : Math.round(113 - grad * 35);
      const bb = isKnot ? 245 : Math.round(155 - grad * 15);
      r = Math.round(r * (1 - t) + br * t);
      g = Math.round(g * (1 - t) + bg * t);
      b = Math.round(b * (1 - t) + bb * t);
    }
  }
  return [r, g, b, a];
}

function renderIconBmp(size) {
  const xorBytes = size * size * 4;
  const andRowStride = Math.ceil(size / 32) * 4;
  const andBytes = andRowStride * size;
  const headerSize = 40;
  const buf = Buffer.alloc(headerSize + xorBytes + andBytes);
  buf.writeUInt32LE(headerSize, 0);
  buf.writeInt32LE(size, 4);
  buf.writeInt32LE(size * 2, 8);
  buf.writeUInt16LE(1, 12);
  buf.writeUInt16LE(32, 14);
  buf.writeUInt32LE(0, 16);
  buf.writeUInt32LE(xorBytes + andBytes, 20);
  for (let y = 0; y < size; y++) {
    const sy = size - 1 - y;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = renderPixel(x, sy, size);
      const off = headerSize + (y * size + x) * 4;
      buf[off] = b;
      buf[off + 1] = g;
      buf[off + 2] = r;
      buf[off + 3] = a;
    }
  }
  return buf;
}

export function writeLebgoonPng(dest, size = 256) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    const rowOff = y * stride;
    raw[rowOff] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = renderPixel(x, y, size);
      const off = rowOff + 1 + x * 4;
      raw[off] = r;
      raw[off + 1] = g;
      raw[off + 2] = b;
      raw[off + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = deflateSync(raw, { level: 9 });
  const png = Buffer.concat([sig, pngChunk("IHDR", ihdr), pngChunk("IDAT", idat), pngChunk("IEND", Buffer.alloc(0))]);
  writeFileSync(dest, png);
  return dest;
}

export function writeLebgoonIco(dest = OUT) {
  const sizes = [16, 32, 48, 64];
  const images = sizes.map(renderIconBmp);
  const dirSize = 6 + sizes.length * 16;
  const totalSize = dirSize + images.reduce((s, b) => s + b.length, 0);
  const ico = Buffer.alloc(totalSize);
  ico.writeUInt16LE(0, 0);
  ico.writeUInt16LE(1, 2);
  ico.writeUInt16LE(sizes.length, 4);
  let offset = dirSize;
  for (let i = 0; i < sizes.length; i++) {
    const s = sizes[i];
    const img = images[i];
    const e = 6 + i * 16;
    ico[e] = s >= 256 ? 0 : s;
    ico[e + 1] = s >= 256 ? 0 : s;
    ico.writeUInt16LE(1, e + 4);
    ico.writeUInt16LE(32, e + 6);
    ico.writeUInt32LE(img.length, e + 8);
    ico.writeUInt32LE(offset, e + 12);
    img.copy(ico, offset);
    offset += img.length;
  }
  writeFileSync(dest, ico);
  return dest;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log("Generated", writeLebgoonIco());
}
