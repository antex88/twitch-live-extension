import { browser } from 'wxt/browser';
import { initialsOf } from './format';
import { composeAvatarIcon } from './notification-image';
import { channelUrl } from './twitch/urls';
import type { LiveStream } from './types';

const PREFIX = 'live:';
const FALLBACK_ICON = '/icon/128.png' as const;

/**
 * Ennyi idő után a bővítmény maga zárja be az értesítést. Linuxon (KDE/GNOME) a Chrome
 * a rendszer értesítéskezelőjére bízza az eltüntetést, ami gyakran kézi bezárásig
 * fent hagyja – ezért explicit bezárjuk.
 */
export const NOTIFICATION_AUTO_CLOSE_MS = 5_000;

/** Az értesítés id-ja hordozza a csatornanevet, így a kattintáskezelő SW-újraindulás után is tudja, mit nyisson meg. */
export function notificationIdFor(stream: LiveStream): string {
  return `${PREFIX}${stream.userLogin}:${stream.id}`;
}

export function loginFromNotificationId(id: string): string | null {
  if (!id.startsWith(PREFIX)) return null;
  const login = id.slice(PREFIX.length).split(':')[0];
  return login || null;
}

export async function showLiveNotification(
  stream: LiveStream,
  autoCloseMs: number = NOTIFICATION_AUTO_CLOSE_MS,
): Promise<void> {
  const icon = await composeAvatarIcon({
    avatarUrl: stream.profileImageUrl,
    initials: initialsOf(stream.userName),
  });

  const id = notificationIdFor(stream);
  await browser.notifications.create(id, {
    type: 'basic',
    iconUrl: icon ?? browser.runtime.getURL(FALLBACK_ICON),
    title: `${stream.userName} élőben van!`,
    message: stream.title || 'Élő adás indult',
    contextMessage: stream.gameName || undefined,
    priority: 0,
    requireInteraction: false,
    // Alapból néma felugró ablak. Ha a streamernél be van kapcsolva a hang, azt a
    // bővítmény maga játssza le (offscreen dokumentum), így nem szól két hang.
    silent: true,
  });

  // Az MV3 Service Worker egy esemény után kb. 30 mp-ig életben marad, így az 5 mp-es időzítő lefut.
  // Ha közben rákattintottál, a bezárás már megtörtént – a clear() ilyenkor egyszerűen false-t ad.
  setTimeout(() => {
    void browser.notifications.clear(id).catch(() => undefined);
  }, autoCloseMs);
}

export async function openChannel(userLogin: string): Promise<void> {
  await browser.tabs.create({ url: channelUrl(userLogin) });
}
