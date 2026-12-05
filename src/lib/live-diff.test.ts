import { describe, expect, it } from 'vitest';
import { makeStream } from '../../tests/fixtures';
import { diffLiveStreams, sortStreams } from './live-diff';

describe('diffLiveStreams', () => {
  const a = makeStream({ id: 'a' });
  const b = makeStream({ id: 'b' });

  it('új adásról értesít', () => {
    const res = diffLiveStreams([a, b], ['a']);
    expect(res.toNotify.map((s) => s.id)).toEqual(['b']);
    expect(res.notifiedIds).toEqual(['a', 'b']);
  });

  it('ugyanarról az adásról nem értesít kétszer', () => {
    const first = diffLiveStreams([a], []);
    const second = diffLiveStreams([a], first.notifiedIds);
    expect(first.toNotify).toHaveLength(1);
    expect(second.toNotify).toHaveLength(0);
  });

  it('a befejeződött adások kikerülnek, egy új adás (új id) újra értesít', () => {
    const ended = diffLiveStreams([], ['a']);
    expect(ended.notifiedIds).toEqual([]);
    const restarted = diffLiveStreams([makeStream({ id: 'a2' })], ended.notifiedIds);
    expect(restarted.toNotify.map((s) => s.id)).toEqual(['a2']);
  });

  it('silent módban (első futás) nem értesít, de rögzíti az alapállapotot', () => {
    const res = diffLiveStreams([a, b], [], true);
    expect(res.toNotify).toEqual([]);
    expect(res.notifiedIds).toEqual(['a', 'b']);
  });
});

describe('sortStreams', () => {
  it('nézőszám szerint csökkenőbe rendez, az eredetit nem módosítja', () => {
    const input = [makeStream({ id: 'x', viewerCount: 5 }), makeStream({ id: 'y', viewerCount: 50 })];
    expect(sortStreams(input).map((s) => s.id)).toEqual(['y', 'x']);
    expect(input[0]?.id).toBe('x');
  });
});
