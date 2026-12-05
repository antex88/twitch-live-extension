import { describe, expect, it } from 'vitest';
import { formatRelative, formatUptime, formatViewers, initialsOf } from './format';

describe('format', () => {
  it('formatViewers', () => {
    expect(formatViewers(987)).toBe('987');
    expect(formatViewers(12_840)).toMatch(/^12,8\s?E$/);
  });

  it('formatUptime', () => {
    const start = '2026-12-05T10:00:00.000Z';
    const base = Date.parse(start);
    expect(formatUptime(start, base + 47 * 60_000)).toBe('47 p');
    expect(formatUptime(start, base + 185 * 60_000)).toBe('3 ó 05 p');
  });

  it('formatRelative', () => {
    expect(formatRelative(0, 10_000)).toBe('épp most');
    expect(formatRelative(0, 3 * 60_000)).toBe('3 perce');
  });

  it('initialsOf', () => {
    expect(initialsOf('EszakiFeny_Gaming')).toBe('ES');
    expect(initialsOf('_x')).toBe('X');
    expect(initialsOf('Ödön')).toBe('ÖD');
  });
});
