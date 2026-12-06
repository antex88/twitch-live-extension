import { describe, expect, it, vi } from 'vitest';
import { makeStream } from '../../tests/fixtures';
import { checkLiveStreams, createSerializedChecker } from './live-checker';
import { baselineDoneItem, liveSnapshotItem, notifiedStreamIdsItem } from './storage';
import { AuthRequiredError, type StreamProvider } from './streams/provider';
import type { LiveStream } from './types';

function providerReturning(...rounds: LiveStream[][]): StreamProvider {
  const fn = vi.fn<() => Promise<LiveStream[]>>();
  for (const r of rounds) fn.mockResolvedValueOnce(r);
  return { status: 'connected', getLiveFollowedStreams: fn, getFollowedChannels: async () => [] };
}

describe('checkLiveStreams', () => {
  it('első futáskor nem küld értesítést, csak elmenti az állapotot', async () => {
    const notify = vi.fn().mockResolvedValue(undefined);
    const snap = await checkLiveStreams({
      provider: providerReturning([makeStream({ id: 'a' })]),
      notify,
      now: () => 1000,
    });
    expect(notify).not.toHaveBeenCalled();
    expect(snap.streams).toHaveLength(1);
    expect(snap.lastCheckedAt).toBe(1000);
    expect(await notifiedStreamIdsItem.getValue()).toEqual(['a']);
    expect(await baselineDoneItem.getValue()).toBe(true);
  });

  it('új adásról egyszer értesít, és a befejeződött adás kikerül a listából', async () => {
    const notify = vi.fn().mockResolvedValue(undefined);
    const a = makeStream({ id: 'a', viewerCount: 10 });
    const b = makeStream({ id: 'b', userLogin: 'b', viewerCount: 20 });
    const provider = providerReturning([a], [a, b], [a, b], [b]);

    await checkLiveStreams({ provider, notify }); // alapállapot
    await checkLiveStreams({ provider, notify }); // b indul
    await checkLiveStreams({ provider, notify }); // semmi új
    const last = await checkLiveStreams({ provider, notify }); // a befejezi

    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith(b);
    expect(last.streams.map((s) => s.id)).toEqual(['b']);
    expect(await notifiedStreamIdsItem.getValue()).toEqual(['b']);
  });

  it('a már értesített állapot túléli a „Service Worker újraindulást” (tárolóból olvas)', async () => {
    await baselineDoneItem.setValue(true);
    await notifiedStreamIdsItem.setValue(['a']);
    const notify = vi.fn().mockResolvedValue(undefined);
    await checkLiveStreams({ provider: providerReturning([makeStream({ id: 'a' })]), notify });
    expect(notify).not.toHaveBeenCalled();
  });

  it('hiba esetén megtartja az utolsó listát és jelzi az állapotot', async () => {
    const notify = vi.fn();
    await checkLiveStreams({ provider: providerReturning([makeStream({ id: 'a' })]), notify });

    const failing: StreamProvider = {
      status: 'connected',
      getLiveFollowedStreams: () => Promise.reject(new Error('hálózati hiba')),
      getFollowedChannels: async () => [],
    };
    const snap = await checkLiveStreams({ provider: failing, notify });
    expect(snap.status).toBe('error');
    expect(snap.error).toBe('hálózati hiba');
    expect(snap.streams.map((s) => s.id)).toEqual(['a']);
    expect((await liveSnapshotItem.getValue()).status).toBe('error');
  });

  it('hitelesítési hibánál unauthenticated állapotot jelez', async () => {
    const snap = await checkLiveStreams({
      provider: {
        status: 'connected',
        getLiveFollowedStreams: () => Promise.reject(new AuthRequiredError()),
        getFollowedChannels: async () => [],
      },
      notify: vi.fn(),
    });
    expect(snap.status).toBe('unauthenticated');
  });
});

describe('createSerializedChecker', () => {
  it('párhuzamos hívásokból egyetlen futás lesz', async () => {
    let resolve!: () => void;
    const run = vi.fn(
      () => new Promise<never>((r) => (resolve = r as () => void)) as unknown as ReturnType<typeof checkLiveStreams>,
    );
    const check = createSerializedChecker(run);
    const p1 = check();
    const p2 = check();
    expect(p1).toBe(p2);
    expect(run).toHaveBeenCalledTimes(1);
    resolve();
    await p1;
    void check();
    expect(run).toHaveBeenCalledTimes(2);
  });
});
