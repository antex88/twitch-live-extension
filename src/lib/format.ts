const compact = new Intl.NumberFormat('hu-HU', { notation: 'compact', maximumFractionDigits: 1 });
const full = new Intl.NumberFormat('hu-HU');

/** 987 → „987”, 12840 → „12,8 E” */
export function formatViewers(count: number): string {
  return count < 10_000 ? full.format(count) : compact.format(count);
}

/** Adás időtartama: „47 p”, „3 ó 05 p”. */
export function formatUptime(startedAt: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 60_000));
  if (minutes < 60) return `${minutes} p`;
  const h = Math.floor(minutes / 60);
  const m = String(minutes % 60).padStart(2, '0');
  return `${h} ó ${m} p`;
}

/** Relatív időpont: „épp most”, „3 perce”. */
export function formatRelative(time: number, now: number): string {
  const sec = Math.max(0, Math.round((now - time) / 1000));
  if (sec < 45) return 'épp most';
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} perce`;
  return `${Math.round(min / 60)} órája`;
}

/** Monogram a megjelenítendő névből: „EszakiFeny_Gaming” → „ES”. */
export function initialsOf(name: string): string {
  return name.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase();
}
