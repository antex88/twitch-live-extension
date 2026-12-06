import type { FollowedChannel, LiveSnapshot } from './types';

/** Popup → háttér üzenetek. */
export type RuntimeMessage =
  | { type: 'refresh-live' }
  | { type: 'login' }
  | { type: 'logout' }
  /** A beállítások oldal kéri a követett csatornák friss listáját. */
  | { type: 'refresh-follows' };

export type RefreshResponse = { ok: true; snapshot: LiveSnapshot } | { ok: false; error: string };
export type AuthResponse = { ok: true } | { ok: false; error: string };
export type FollowsResponse =
  | { ok: true; channels: FollowedChannel[] }
  | { ok: false; error: string; unauthenticated: boolean };

const TYPES = new Set<RuntimeMessage['type']>(['refresh-live', 'login', 'logout', 'refresh-follows']);

export function isRuntimeMessage(msg: unknown): msg is RuntimeMessage {
  return (
    typeof msg === 'object' &&
    msg !== null &&
    TYPES.has((msg as { type?: unknown }).type as RuntimeMessage['type'])
  );
}
