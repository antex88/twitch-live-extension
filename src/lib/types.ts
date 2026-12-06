/**
 * A bővítmény saját, Twitch-független adatmodellje.
 * A UI és a háttérlogika csak ezt ismeri; a Helix-válaszokat a mapper alakítja át.
 */
export interface LiveStream {
  /** A Helix stream azonosító – adásonként egyedi, ezért erre építjük a deduplikálást. */
  id: string;
  userId: string;
  /** Csatornanév (URL-ben használt, kisbetűs). */
  userLogin: string;
  /** Megjelenítendő név. */
  userName: string;
  title: string;
  gameName: string;
  viewerCount: number;
  /** ISO 8601 időbélyeg. */
  startedAt: string;
  /** Helix sablon-URL `{width}` és `{height}` helyőrzőkkel, vagy kész URL (mock). */
  thumbnailUrl: string;
  profileImageUrl: string;
}

export type ConnectionStatus =
  /** Mock adatforrás – még nincs Twitch-kapcsolat. */
  | 'mock'
  | 'connected'
  /** Nincs érvényes token, be kell jelentkezni. */
  | 'unauthenticated'
  | 'error';

export interface LiveSnapshot {
  streams: LiveStream[];
  /** Utolsó sikeres ellenőrzés (epoch ms), null ha még nem volt. */
  lastCheckedAt: number | null;
  status: ConnectionStatus;
  /** Utolsó hiba üzenete, ha az utolsó ellenőrzés sikertelen volt. */
  error: string | null;
}

/** Egy követett csatorna (élő vagy nem) – a hangbeállítások listájához. */
export interface FollowedChannel {
  id: string;
  /** Csatornanév (kisbetűs) – ehhez kötjük a hangbeállítást. */
  login: string;
  name: string;
  profileImageUrl: string;
}
