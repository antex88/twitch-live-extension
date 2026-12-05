import { browser } from 'wxt/browser';
import type { LiveSnapshot } from './types';

export const BADGE_COLOR = '#e5141f';
const DEFAULT_TITLE = 'Élő követett streamerek';

export interface BadgeState {
  text: string;
  title: string;
}

/**
 * Az ikon jelvénye a pillanatnyi állapotból (tiszta függvény):
 * - élő adások száma piros jelvényen (99 felett „99+”),
 * - üres jelvény, ha senki sem él vagy nincs bejelentkezve,
 * - átmeneti hibánál a snapshot az utolsó ismert listát tartalmazza, így a szám megmarad.
 */
export function badgeStateFor(snapshot: LiveSnapshot): BadgeState {
  if (snapshot.status === 'unauthenticated') {
    return { text: '', title: `${DEFAULT_TITLE} – jelentkezz be a Twitch-fiókoddal` };
  }
  const count = snapshot.streams.length;
  if (count === 0) return { text: '', title: `${DEFAULT_TITLE} – most senki sem él` };
  return {
    text: count > 99 ? '99+' : String(count),
    title: `${count} követett streamer él most`,
  };
}

export async function updateBadge(snapshot: LiveSnapshot): Promise<void> {
  const { text, title } = badgeStateFor(snapshot);
  await Promise.all([
    browser.action.setBadgeText({ text }),
    browser.action.setBadgeBackgroundColor({ color: BADGE_COLOR }),
    browser.action.setBadgeTextColor({ color: '#ffffff' }),
    browser.action.setTitle({ title }),
  ]);
}
