// Minimális PNG-kódoló függőségek nélkül (node:zlib), 4×4 élsimítással.
import { deflateSync } from 'node:zlib';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** Előjeles távolság egy lekerekített téglalaptól. */
export function roundRect(x, y, cx, cy, hw, hh, r) {
  const qx = Math.abs(x - cx) - hw + r;
  const qy = Math.abs(y - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * @param {number} width
 * @param {number} height
 * @param {(x: number, y: number) => [number, number, number, number]} pixel
 *   Normalizált (0..1) koordinátákból RGBA szín.
 */
export function encodePng(width, height, pixel) {
  return encodeRgba(width, height, renderRgba(width, height, pixel));
}

/** RGBA pixelek renderelése (4×4 élsimítással) – soronként szűrőbájttal, PNG-hez előkészítve. */
export function renderRgba(width, height, pixel) {
  const SS = 4;
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let py = 0; py < height; py++) {
    raw[py * stride] = 0;
    for (let px = 0; px < width; px++) {
      const acc = [0, 0, 0, 0];
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const c = pixel((px + (sx + 0.5) / SS) / width, (py + (sy + 0.5) / SS) / height);
          acc[0] += c[0] * c[3];
          acc[1] += c[1] * c[3];
          acc[2] += c[2] * c[3];
          acc[3] += c[3];
        }
      const o = py * stride + 1 + px * 4;
      const a = acc[3];
      raw[o] = a ? acc[0] / a : 0;
      raw[o + 1] = a ? acc[1] / a : 0;
      raw[o + 2] = a ? acc[2] / a : 0;
      raw[o + 3] = a / (SS * SS);
    }
  }
  return raw;
}

/** Előre renderelt (szűrőbájtos) RGBA adatból PNG. */
export function encodeRgba(width, height, raw) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
