import { describe, expect, it } from 'vitest';
import { buildThumbnailUrl, channelUrl, THUMBNAIL_REFRESH_MS } from './urls';

const TEMPLATE = 'https://static-cdn.jtvnw.net/previews-ttv/live_user_foo-{width}x{height}.jpg';

describe('buildThumbnailUrl', () => {
  it('kitölti a méret-helyőrzőket (16:9)', () => {
    expect(buildThumbnailUrl(TEMPLATE, 640, 360, 0)).toBe(
      'https://static-cdn.jtvnw.net/previews-ttv/live_user_foo-640x360.jpg?t=0',
    );
  });

  it('percenként új cache-busting paramétert ad, percen belül ugyanazt', () => {
    const t0 = 10 * THUMBNAIL_REFRESH_MS;
    expect(buildThumbnailUrl(TEMPLATE, 1, 1, t0)).toBe(buildThumbnailUrl(TEMPLATE, 1, 1, t0 + 59_000));
    expect(buildThumbnailUrl(TEMPLATE, 1, 1, t0)).not.toBe(
      buildThumbnailUrl(TEMPLATE, 1, 1, t0 + THUMBNAIL_REFRESH_MS),
    );
  });

  it('a data URL-eket érintetlenül hagyja', () => {
    expect(buildThumbnailUrl('data:image/svg+xml,abc')).toBe('data:image/svg+xml,abc');
  });
});

describe('channelUrl', () => {
  it('a csatorna URL-jét adja', () => {
    expect(channelUrl('pixelpilota')).toBe('https://www.twitch.tv/pixelpilota');
  });
});
