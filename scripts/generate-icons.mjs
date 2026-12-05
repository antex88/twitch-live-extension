// Bővítmény-ikonok generálása (függőségek nélkül, előjeles távolságmezőkkel rajzolva).
// Futtatás: npm run icons  →  public/icon/{16,32,48,128}.png
//
// Motívum: lila–bíbor lekerekített négyzet, fehér lejátszás-háromszög, jobb felül piros „élő” pont,
// amelyből „adás” hullámívek sugároznak a háromszög felé. Kis méreteken kevesebb ív, hogy éles maradjon.
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng, hexToRgb, roundRect } from './lib/png.mjs';

const SIZES = [16, 32, 48, 128];
const OUT = new URL('../public/icon/', import.meta.url);

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** Lágy él: 1 az alakzaton belül, 0 kívül, `aa` szélességű átmenettel. */
const fill = (d, aa) => clamp01(0.5 - d / aa);

/** Előjeles távolság egy háromszögtől (Inigo Quilez nyomán). */
function sdTriangle(px, py, a, b, c) {
  const e = [[b[0] - a[0], b[1] - a[1]], [c[0] - b[0], c[1] - b[1]], [a[0] - c[0], a[1] - c[1]]];
  const v = [[px - a[0], py - a[1]], [px - b[0], py - b[1]], [px - c[0], py - c[1]]];
  const s = Math.sign(e[0][0] * e[2][1] - e[0][1] * e[2][0]);
  let dist = Infinity;
  let sign = Infinity;
  for (let i = 0; i < 3; i++) {
    const [ex, ey] = e[i];
    const [vx, vy] = v[i];
    const t = clamp01((vx * ex + vy * ey) / (ex * ex + ey * ey));
    const qx = vx - ex * t;
    const qy = vy - ey * t;
    dist = Math.min(dist, qx * qx + qy * qy);
    sign = Math.min(sign, s * (vx * ey - vy * ex));
  }
  return -Math.sqrt(dist) * Math.sign(sign);
}

/** Körív (lekerekített végekkel): középpont, sugár, félszög (radián, jobbra nézve), vastagság. */
function sdArc(px, py, cx, cy, r, halfAngle, width) {
  const ang = Math.max(-halfAngle, Math.min(halfAngle, Math.atan2(py - cy, px - cx)));
  const ax = cx + Math.cos(ang) * r;
  const ay = cy + Math.sin(ang) * r;
  return Math.hypot(px - ax, py - ay) - width / 2;
}

const C_TOP = hexToRgb('#a36bff');
const C_MID = hexToRgb('#6d28d9');
const C_BOT = hexToRgb('#3b0f8c');
const C_GLOW = hexToRgb('#e0379b');
const WHITE = [255, 255, 255];
const LIVE = hexToRgb('#ff2d3b');
const LIVE_HI = hexToRgb('#ff7a84');

function makePixel(size) {
  const aa = 1.4 / size; // élsimítás szélessége normalizált egységben
  const small = size <= 32;

  // Geometria (normalizált 0..1 koordináták)
  const playC = small ? [0.42, 0.6] : [0.41, 0.6];
  const tri = small ? 0.21 : 0.19;
  const triRound = small ? 0.035 : 0.03;
  // Jobbra mutató háromszög a playC körül
  const A = [playC[0] - tri * 0.75, playC[1] - tri];
  const B = [playC[0] - tri * 0.75, playC[1] + tri];
  const Cc = [playC[0] + tri * 1.05, playC[1]];
  const dot = small ? { c: [0.76, 0.24], r: 0.15, ring: 0.05 } : { c: [0.765, 0.235], r: 0.12, ring: 0.035 };
  // Az ívek a pontból sugároznak lefelé-balra (135° körül, ±38°)
  const arcs = size <= 16 ? [] : small ? [[0.29, 0.065]] : [[0.215, 0.05], [0.305, 0.05]];
  const ARC_DIR = (135 * Math.PI) / 180;
  const ARC_HALF = (38 * Math.PI) / 180;

  return (x, y) => {
    // Háttér: lekerekített négyzet
    const dBg = roundRect(x, y, 0.5, 0.5, 0.5, 0.5, 0.24);
    const bgA = fill(dBg, aa);
    if (bgA <= 0) return [0, 0, 0, 0];

    // Átlós átmenet + bíbor fény jobb alul + fényes felső rész
    const t = clamp01((x * 0.45 + y * 0.75) / 1.2);
    let col = t < 0.55 ? mix(C_TOP, C_MID, t / 0.55) : mix(C_MID, C_BOT, (t - 0.55) / 0.45);
    const glow = clamp01(1 - Math.hypot(x - 0.95, y - 1.0) / 0.75);
    col = mix(col, C_GLOW, glow * glow * 0.55);
    const sheen = clamp01(1 - Math.hypot((x - 0.3) * 0.8, y + 0.15) / 0.75);
    col = mix(col, WHITE, sheen * sheen * 0.22);
    // Belső világos perem a széleken (üveges hatás) – csak nagy méretben
    if (!small) col = mix(col, WHITE, fill(Math.abs(dBg + 0.018) - 0.006, aa) * 0.18);

    // Hullámívek
    for (const [r, w] of arcs) {
      // Elforgatjuk a pontot, hogy az ív iránya ARC_DIR legyen (az sdArc jobbra néz).
      const dx = x - dot.c[0];
      const dy = y - dot.c[1];
      const rx = dot.c[0] + dx * Math.cos(-ARC_DIR) - dy * Math.sin(-ARC_DIR);
      const ry = dot.c[1] + dx * Math.sin(-ARC_DIR) + dy * Math.cos(-ARC_DIR);
      const a = fill(sdArc(rx, ry, dot.c[0], dot.c[1], r, ARC_HALF, w), aa);
      col = mix(col, WHITE, a * 0.92);
    }

    // Lejátszás-háromszög lágy árnyékkal
    const dTri = sdTriangle(x, y, A, B, Cc) - triRound;
    if (!small) {
      const dSh = sdTriangle(x - 0.012, y - 0.022, A, B, Cc) - triRound;
      col = mix(col, [20, 0, 50], clamp01(0.5 - dSh / 0.06) * 0.35);
    }
    col = mix(col, WHITE, fill(dTri, aa));

    // „Élő” pont: háttérszínű/fehér gyűrű, piros kitöltés, csillanás
    const dDot = Math.hypot(x - dot.c[0], y - dot.c[1]);
    col = mix(col, WHITE, fill(dDot - (dot.r + dot.ring), aa));
    const dotCol = mix(LIVE, LIVE_HI, clamp01(1 - Math.hypot(x - dot.c[0] + dot.r * 0.35, y - dot.c[1] + dot.r * 0.35) / dot.r));
    col = mix(col, dotCol, fill(dDot - dot.r, aa));

    return [...col, 255 * bgA];
  };
}

mkdirSync(OUT, { recursive: true });
for (const s of SIZES) writeFileSync(new URL(`${s}.png`, OUT), encodePng(s, s, makePixel(s)));
console.log(`Ikonok elkészültek: ${SIZES.join(', ')} px`);
