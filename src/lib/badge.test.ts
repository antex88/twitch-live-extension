import { describe, expect, it } from 'vitest';
import { makeStream } from '../../tests/fixtures';
import { badgeStateFor } from './badge';
import type { LiveSnapshot } from './types';

const snap = (overrides: Partial<LiveSnapshot>): LiveSnapshot => ({
  streams: [],
  lastCheckedAt: 1,
  status: 'connected',
  error: null,
  ...overrides,
});

const streams = (n: number) => Array.from({ length: n }, (_, i) => makeStream({ id: String(i) }));

describe('badgeStateFor', () => {
  it('az élő adások számát mutatja', () => {
    expect(badgeStateFor(snap({ streams: streams(3) }))).toEqual({
      text: '3',
      title: '3 követett streamer él most',
    });
  });

  it('99 felett „99+”', () => {
    expect(badgeStateFor(snap({ streams: streams(120) })).text).toBe('99+');
  });

  it('senki sem él → nincs jelvény', () => {
    expect(badgeStateFor(snap({})).text).toBe('');
  });

  it('kijelentkezve nincs jelvény, a felirat bejelentkezést kér', () => {
    const s = badgeStateFor(snap({ status: 'unauthenticated' }));
    expect(s.text).toBe('');
    expect(s.title).toMatch(/jelentkezz be/);
  });

  it('átmeneti hibánál az utolsó ismert szám marad', () => {
    expect(badgeStateFor(snap({ status: 'error', error: 'x', streams: streams(2) })).text).toBe('2');
  });
});
