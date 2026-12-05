/** A Twitch-alkalmazás publikus Client ID-ja a `.env` fájlból (build időben). */
export const TWITCH_CLIENT_ID = (import.meta.env.WXT_TWITCH_CLIENT_ID ?? '').trim();

/** Fejlesztői kapcsoló: mock adatok akkor is, ha van Client ID. */
export const FORCE_MOCK = import.meta.env.WXT_USE_MOCK === 'true';

/** A követett, élő csatornák lekéréséhez ennyi elég – a legkisebb szükséges jogosultság. */
export const TWITCH_SCOPES = ['user:read:follows'] as const;

export function isTwitchConfigured(): boolean {
  return TWITCH_CLIENT_ID.length > 0;
}
