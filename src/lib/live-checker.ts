import { diffLiveStreams, sortStreams } from './live-diff';
import { baselineDoneItem, liveSnapshotItem, notifiedStreamIdsItem } from './storage';
import { AuthRequiredError, type StreamProvider } from './streams/provider';
import type { LiveSnapshot, LiveStream } from './types';

export interface LiveCheckerDeps {
  provider: StreamProvider;
  notify: (stream: LiveStream) => Promise<void>;
  now?: () => number;
}

/**
 * Egy teljes ellenőrzési kör: lekérés → összevetés → értesítés → állapot mentése.
 * Minden állapot a Storage-ban van, így a Service Worker bármikor újraindulhat.
 */
export async function checkLiveStreams(deps: LiveCheckerDeps): Promise<LiveSnapshot> {
  const now = deps.now ?? Date.now;
  const previous = await liveSnapshotItem.getValue();

  let streams: LiveStream[];
  try {
    streams = sortStreams(await deps.provider.getLiveFollowedStreams());
  } catch (err) {
    // Átmeneti hibánál megtartjuk az utolsó ismert listát, csak az állapotot jelezzük.
    // Bejelentkezés hiányában viszont nem mutatunk régi (esetleg más fiókhoz tartozó) adatot.
    const authMissing = err instanceof AuthRequiredError;
    const snapshot: LiveSnapshot = {
      ...previous,
      streams: authMissing ? [] : previous.streams,
      status: authMissing ? 'unauthenticated' : 'error',
      error: err instanceof Error ? err.message : String(err),
    };
    await liveSnapshotItem.setValue(snapshot);
    return snapshot;
  }

  const [notified, baselineDone] = await Promise.all([
    notifiedStreamIdsItem.getValue(),
    baselineDoneItem.getValue(),
  ]);
  const { toNotify, notifiedIds } = diffLiveStreams(streams, notified, !baselineDone);

  // Előbb mentjük a „már értesítve” állapotot, így egy közbeni SW-leállás után sem duplikálódik az értesítés.
  await Promise.all([notifiedStreamIdsItem.setValue(notifiedIds), baselineDoneItem.setValue(true)]);

  const snapshot: LiveSnapshot = {
    streams,
    lastCheckedAt: now(),
    status: deps.provider.status,
    error: null,
  };
  await liveSnapshotItem.setValue(snapshot);

  await Promise.allSettled(toNotify.map((s) => deps.notify(s)));
  return snapshot;
}

/**
 * Egyszerre csak egy ellenőrzés fusson (pl. alarm és popup-megnyitás egyszerre érkezik):
 * a párhuzamos hívók ugyanazt a folyamatban lévő Promise-t kapják.
 */
export function createSerializedChecker(run: () => Promise<LiveSnapshot>) {
  let inFlight: Promise<LiveSnapshot> | null = null;
  return (): Promise<LiveSnapshot> => {
    inFlight ??= run().finally(() => {
      inFlight = null;
    });
    return inFlight;
  };
}
