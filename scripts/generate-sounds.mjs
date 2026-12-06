// A beépített értesítési hangok szintetizálása (public/sounds/*.wav).
// Saját, egyszerű szinuszhangok – nincs külső hangforrás vagy licenc.
// Futtatás: npm run sounds
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 22_050;
const OUT = new URL('../public/sounds/', import.meta.url).pathname;

/** Egy hang: frekvencia (Hz), kezdés (s), lecsengés ideje (s), hangerő és felhangok [szorzó, arány]. */
function render(duration, notes) {
  const samples = new Float32Array(Math.round(duration * RATE));
  for (const { freq, start, decay, gain, partials = [[1, 1]] } of notes) {
    const from = Math.round(start * RATE);
    for (let i = from; i < samples.length; i++) {
      const t = (i - from) / RATE;
      const attack = Math.min(1, t / 0.004); // kattanásmentes indulás
      const env = attack * Math.exp(-t / decay);
      if (env < 1e-4 && t > 0.05) break;
      let value = 0;
      for (const [mult, amp] of partials) value += amp * Math.sin(2 * Math.PI * freq * mult * t);
      samples[i] += gain * env * value;
    }
  }
  return samples;
}

function wav(samples) {
  const peak = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round((v / peak) * 0.85 * 32767), i * 2));
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16); // fmt chunk méret
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const SOUNDS = {
  // Két felfelé lépő hang, puha felhangokkal.
  chime: render(1.1, [
    { freq: 880, start: 0, decay: 0.35, gain: 0.8, partials: [[1, 1], [2, 0.25], [3, 0.08]] },
    { freq: 1318.5, start: 0.16, decay: 0.45, gain: 0.8, partials: [[1, 1], [2, 0.2], [3, 0.06]] },
  ]),
  // Rövid, tiszta pittyenés.
  ping: render(0.45, [{ freq: 1760, start: 0, decay: 0.09, gain: 1, partials: [[1, 1], [2, 0.1]] }]),
  // Harangszerű, nem harmonikus felhangokkal.
  bell: render(1.8, [
    { freq: 660, start: 0, decay: 0.6, gain: 1, partials: [[1, 1], [2.76, 0.45], [5.4, 0.2], [8.93, 0.08]] },
  ]),
};

mkdirSync(OUT, { recursive: true });
for (const [name, samples] of Object.entries(SOUNDS)) {
  writeFileSync(`${OUT}${name}.wav`, wav(samples));
  console.log(`✔ public/sounds/${name}.wav (${samples.length} minta)`);
}
