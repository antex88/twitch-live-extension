/** A Twitch CDN kb. percenként frissíti az élő előnézeti képeket. */
export const THUMBNAIL_REFRESH_MS = 60_000;

export function channelUrl(userLogin: string): string {
  return `https://www.twitch.tv/${encodeURIComponent(userLogin)}`;
}

/**
 * A Helix `thumbnail_url` sablonból kész URL-t készít.
 * Egy percenként változó `t` paramétert fűz hozzá, hogy a böngésző-gyorsítótár
 * ne mutasson elavult képkockát. Nem-http URL-eket (pl. mock data URL) érintetlenül hagy.
 */
export function buildThumbnailUrl(
  template: string,
  width = 440,
  height = 248,
  now: number = Date.now(),
): string {
  if (!/^https?:/i.test(template)) return template;
  const url = template.replace('{width}', String(width)).replace('{height}', String(height));
  const bucket = Math.floor(now / THUMBNAIL_REFRESH_MS);
  return `${url}${url.includes('?') ? '&' : '?'}t=${bucket}`;
}
