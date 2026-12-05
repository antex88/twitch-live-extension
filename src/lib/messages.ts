import type { LiveSnapshot } from './types';

/** Popup → háttér üzenetek. */
export type RuntimeMessage = { type: 'refresh-live' } | { type: 'login' } | { type: 'logout' };

export type RefreshResponse = { ok: true; snapshot: LiveSnapshot } | { ok: false; error: string };
export type AuthResponse = { ok: true } | { ok: false; error: string };

const TYPES = new Set<RuntimeMessage['type']>(['refresh-live', 'login', 'logout']);

export function isRuntimeMessage(msg: unknown): msg is RuntimeMessage {
  return (
    typeof msg === 'object' &&
    msg !== null &&
    TYPES.has((msg as { type?: unknown }).type as RuntimeMessage['type'])
  );
}
