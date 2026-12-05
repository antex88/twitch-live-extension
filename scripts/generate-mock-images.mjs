// Mock stream-bélyegképek (PNG, 16:9) generálása a mock-seeds.json alapján.
// PNG kell, mert a Chrome-értesítések SVG-t nem tudnak megjeleníteni.
// Futtatás: npm run mock-images  →  public/mock/<login>.png
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { hexToRgb, encodePng } from './lib/png.mjs';

const seeds = JSON.parse(
  readFileSync(new URL('../src/lib/streams/mock-seeds.json', import.meta.url), 'utf8'),
);
const OUT = new URL('../public/mock/', import.meta.url);
const W = 352;
const H = 198;

function thumbnail([fromHex, toHex], index) {
  const from = hexToRgb(fromHex);
  const to = hexToRgb(toHex);
  // Streamerenként kicsit más „jelenet”: két elmosódott kör és egy horizont-sáv.
  const c1 = [0.78 - index * 0.07, 0.3];
  const c2 = [0.18 + index * 0.05, 0.95];
  return (x, y) => {
    const t = (x * 0.6 + y * 0.4);
    let col = from.map((f, i) => f + (to[i] - f) * t);
    const d1 = Math.hypot((x - c1[0]) * (W / H), y - c1[1]);
    if (d1 < 0.42) col = col.map((v) => v + (255 - v) * 0.1);
    const d2 = Math.hypot((x - c2[0]) * (W / H), y - c2[1]);
    if (d2 < 0.55) col = col.map((v) => v * 0.82);
    if (Math.abs(y - (0.62 + Math.sin(x * 6 + index) * 0.05)) < 0.012) col = col.map((v) => v + (255 - v) * 0.35);
    return [...col, 255];
  };
}

mkdirSync(OUT, { recursive: true });
seeds.forEach((seed, i) => {
  writeFileSync(new URL(`${seed.login}.png`, OUT), encodePng(W, H, thumbnail(seed.colors, i)));
});
console.log(`Mock bélyegképek elkészültek: ${seeds.length} db (${W}×${H})`);
