import { storage } from 'wxt/utils/storage';
import type { FollowedChannel, LiveSnapshot } from './types';

export const EMPTY_SNAPSHOT: LiveSnapshot = {
  streams: [],
  lastCheckedAt: null,
  status: 'mock',
  error: null,
};

/** Az utolsó ismert élő lista – a popup ebből olvas, és figyeli a változását. */
export const liveSnapshotItem = storage.defineItem<LiveSnapshot>('local:liveSnapshot', {
  fallback: EMPTY_SNAPSHOT,
});

/**
 * Azoknak az adásoknak (stream id) a listája, amelyekről már ment értesítés.
 * `local:` tárolóban van, így túléli a Service Worker és a böngésző újraindulását is.
 */
export const notifiedStreamIdsItem = storage.defineItem<string[]>('local:notifiedStreamIds', {
  fallback: [],
});

/** Volt-e már legalább egy sikeres ellenőrzés (az első futás csak alapállapotot rögzít). */
export const baselineDoneItem = storage.defineItem<boolean>('local:baselineDone', {
  fallback: false,
});

export interface FollowedChannelsCache {
  channels: FollowedChannel[];
  /** Utolsó sikeres lekérés (epoch ms), null ha még nem volt. */
  fetchedAt: number | null;
}

/** A követett csatornák listája a hangbeállításokhoz (a beállítások oldal frissíti). */
export const followedChannelsItem = storage.defineItem<FollowedChannelsCache>('local:followedChannels', {
  fallback: { channels: [], fetchedAt: null },
});

/**
 * Fiókváltáskor (be-/kijelentkezés) mindent alaphelyzetbe állítunk: a következő
 * ellenőrzés újra csak alapállapotot rögzít, így nem jön értesítés-áradat.
 */
export async function resetLiveState(): Promise<void> {
  await Promise.all([
    liveSnapshotItem.setValue(EMPTY_SNAPSHOT),
    notifiedStreamIdsItem.setValue([]),
    baselineDoneItem.setValue(false),
    // Másik fiók: más a követési lista. A hangbeállítások (csatornanév szerint) megmaradnak.
    followedChannelsItem.setValue({ channels: [], fetchedAt: null }),
  ]);
}
