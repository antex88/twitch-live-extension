// A kész Chrome-buildet a Letöltések mappába másolja, mert a Flatpakként
// telepített Chrome sandboxa nem látja a ~/projects mappát.
// Futtatás: automatikusan az `npm run build` után (postbuild), vagy: npm run export
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const SRC = new URL('../.output/chrome-mv3/', import.meta.url).pathname;
const DOWNLOADS = process.env.XDG_DOWNLOAD_DIR || join(homedir(), 'Downloads');
const DEST = process.env.EXTENSION_EXPORT_DIR || join(DOWNLOADS, 'twitch-live-extension-chrome');
// Jelölőfájl: csak olyan mappát írunk felül, amit ez a szkript hozott létre.
const MARKER = '.exported-by-twitch-live-extension';

if (!existsSync(join(SRC, 'manifest.json'))) {
  console.error(`Nincs build: ${SRC} – előbb futtasd: npm run build`);
  process.exit(1);
}

if (existsSync(DEST)) {
  if (!existsSync(join(DEST, MARKER))) {
    console.error(`A(z) ${DEST} mappa már létezik, de nem ez a szkript hozta létre – nem írom felül.`);
    process.exit(1);
  }
  rmSync(DEST, { recursive: true });
}

cpSync(SRC, DEST, { recursive: true });
writeFileSync(join(DEST, MARKER), `${new Date().toISOString()}\n`);
const { version } = JSON.parse(readFileSync(join(DEST, 'manifest.json'), 'utf8'));
console.log(`✔ Bővítmény (v${version}) exportálva: ${DEST}`);
console.log('  Chrome: chrome://extensions → ↻ a bővítmény kártyáján');
