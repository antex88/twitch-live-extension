import { useCallback, useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import type { RefreshResponse, RuntimeMessage } from '@/lib/messages';
import { liveSnapshotItem } from '@/lib/storage';
import type { LiveSnapshot } from '@/lib/types';

/** Amíg a popup nyitva van, ilyen gyakran kér friss adatot. */
const POPUP_REFRESH_MS = 60_000;

export interface LiveStreamsState {
  snapshot: LiveSnapshot | null;
  /** Első betöltés (még nincs semmilyen adat). */
  loading: boolean;
  /** Folyamatban lévő frissítés (adat már van). */
  refreshing: boolean;
  /** A popup és a háttérfolyamat közti kommunikáció hibája. */
  bridgeError: string | null;
  /** A thumbnail-ok gyorsítótár-töréséhez és az időtartamokhoz használt „most”. */
  now: number;
  refresh: () => Promise<void>;
}

export function useLiveStreams(): LiveStreamsState {
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [bridgeError, setBridgeError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = (await browser.runtime.sendMessage({
        type: 'refresh-live',
      } satisfies RuntimeMessage)) as RefreshResponse | undefined;
      if (res?.ok) {
        setSnapshot(res.snapshot);
        setBridgeError(null);
      } else {
        setBridgeError(res?.error ?? 'A háttérfolyamat nem válaszolt.');
      }
    } catch (err) {
      setBridgeError(err instanceof Error ? err.message : String(err));
    } finally {
      setNow(Date.now());
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    // 1) Azonnal megmutatjuk az utolsó ismert állapotot…
    void liveSnapshotItem.getValue().then((value) => {
      if (!cancelled) setSnapshot((cur) => cur ?? value);
    });
    // 2) …figyeljük a háttérből érkező frissítéseket…
    const unwatch = liveSnapshotItem.watch((value) => setSnapshot(value));
    // 3) …és megnyitáskor, majd percenként friss lekérést kérünk.
    void refresh();
    const timer = setInterval(() => void refresh(), POPUP_REFRESH_MS);
    return () => {
      cancelled = true;
      unwatch();
      clearInterval(timer);
    };
  }, [refresh]);

  return {
    snapshot,
    loading: snapshot === null || (snapshot.lastCheckedAt === null && refreshing),
    refreshing,
    bridgeError,
    now,
    refresh,
  };
}
