import type { LiveStream } from './types';

export interface LiveDiffResult {
  /** Új adások, amelyekről értesítést kell küldeni. */
  toNotify: LiveStream[];
  /** A frissített „már értesítve” lista – csak a még élő adások id-jai maradnak meg. */
  notifiedIds: string[];
}

/**
 * Tiszta függvény: eldönti, mely adásokról kell értesítést küldeni.
 * - Az azonosítás a stream id alapján történik (új adás = új id), így ugyanarról
 *   az adásról sosem megy kétszer értesítés, de egy későbbi újabb adásról igen.
 * - A befejeződött adások id-jai kikerülnek, így a tárolt lista nem nő a végtelenségig.
 * - `silent` (első futás): minden aktuálisat „már értesítettnek” jelöl, értesítés nélkül,
 *   hogy telepítéskor ne jöjjön értesítés-áradat a már régóta futó adásokról.
 */
export function diffLiveStreams(
  current: LiveStream[],
  previouslyNotified: readonly string[],
  silent = false,
): LiveDiffResult {
  const known = new Set(previouslyNotified);
  const toNotify = silent ? [] : current.filter((s) => !known.has(s.id));
  return {
    toNotify,
    notifiedIds: [...new Set(current.map((s) => s.id))],
  };
}

/** Nézőszám szerint csökkenő sorrend (a popup és az értesítések is ezt használják). */
export function sortStreams(streams: LiveStream[]): LiveStream[] {
  return [...streams].sort((a, b) => b.viewerCount - a.viewerCount);
}
