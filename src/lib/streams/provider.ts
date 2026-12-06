import type { ConnectionStatus, FollowedChannel, LiveStream } from '../types';

/** Hiba, ha nincs (érvényes) Twitch-hitelesítés. */
export class AuthRequiredError extends Error {
  constructor(message = 'Twitch-bejelentkezés szükséges.') {
    super(message);
    this.name = 'AuthRequiredError';
  }
}

/**
 * Adatforrás-absztrakció: a háttérlogika ezen keresztül kéri le az élő,
 * követett streameket. Mock és valódi Twitch implementáció cserélhető.
 */
export interface StreamProvider {
  /** Milyen kapcsolati állapotot jelent sikeres lekérés esetén. */
  readonly status: Extract<ConnectionStatus, 'mock' | 'connected'>;
  getLiveFollowedStreams(): Promise<LiveStream[]>;
  /** Az összes követett csatorna (élő és nem élő) – a hangbeállítások listájához. */
  getFollowedChannels(): Promise<FollowedChannel[]>;
}
