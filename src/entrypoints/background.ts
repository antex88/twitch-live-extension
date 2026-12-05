import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { FORCE_MOCK, isTwitchConfigured, TWITCH_CLIENT_ID, TWITCH_SCOPES } from '@/lib/auth/config';
import { createAuthManager } from '@/lib/auth/session';
import { updateBadge } from '@/lib/badge';
import { checkLiveStreams, createSerializedChecker } from '@/lib/live-checker';
import { isRuntimeMessage, type AuthResponse, type RefreshResponse } from '@/lib/messages';
import { loginFromNotificationId, openChannel, showLiveNotification } from '@/lib/notifications';
import { liveSnapshotItem, resetLiveState } from '@/lib/storage';
import { getStreamProvider } from '@/lib/streams';

const ALARM_NAME = 'check-live-streams';
const CHECK_INTERVAL_MINUTES = 1;

export default defineBackground(() => {
  const auth = createAuthManager({
    clientId: TWITCH_CLIENT_ID,
    redirectUri: browser.identity.getRedirectURL(),
    scopes: TWITCH_SCOPES,
    launchWebAuthFlow: (url) => browser.identity.launchWebAuthFlow({ url, interactive: true }),
  });

  const provider = getStreamProvider({
    configured: isTwitchConfigured(),
    forceMock: FORCE_MOCK,
    auth,
  });

  const runCheck = createSerializedChecker(() =>
    checkLiveStreams({ provider, notify: showLiveNotification }),
  );

  // Az ikon jelvénye mindig a tárolt élő-állapotot követi – akár ellenőrzés, akár
  // be-/kijelentkezés változtatta meg. Induláskor a legutóbbi ismert állapotból töltjük.
  liveSnapshotItem.watch((snapshot) => void updateBadge(snapshot).catch(() => undefined));
  void liveSnapshotItem.getValue().then(updateBadge).catch(() => undefined);

  /**
   * Az alarm idempotens létrehozása. MV3-ban a Service Worker bármikor leállhat,
   * az alarm viszont megmarad és felébreszti – ezért csak akkor hozzuk létre, ha még nincs.
   */
  async function ensureAlarm() {
    const existing = await browser.alarms.get(ALARM_NAME);
    if (!existing) {
      await browser.alarms.create(ALARM_NAME, {
        periodInMinutes: CHECK_INTERVAL_MINUTES,
        delayInMinutes: CHECK_INTERVAL_MINUTES,
      });
    }
  }

  async function handleAuth(action: 'login' | 'logout'): Promise<AuthResponse> {
    try {
      if (action === 'login') {
        if (!isTwitchConfigured()) {
          return { ok: false, error: 'Nincs beállítva Twitch Client ID (.env: WXT_TWITCH_CLIENT_ID).' };
        }
        await auth.login();
      } else {
        await auth.logout();
      }
      // Fiókváltás: tiszta lap, hogy ne jöjjön értesítés-áradat a már futó adásokról.
      await resetLiveState();
      void runCheck();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  // A listenereket szinkron, a legfelső szinten kell regisztrálni, hogy az
  // újraindított Service Worker megkapja az őt felébresztő eseményt.
  browser.runtime.onInstalled.addListener(() => {
    void ensureAlarm().then(runCheck);
  });

  browser.runtime.onStartup.addListener(() => {
    void ensureAlarm().then(runCheck);
  });

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM_NAME) void runCheck();
  });

  browser.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!isRuntimeMessage(msg)) return;
    if (msg.type === 'refresh-live') {
      runCheck()
        .then((snapshot) => sendResponse({ ok: true, snapshot } satisfies RefreshResponse))
        .catch((err: unknown) => sendResponse({ ok: false, error: String(err) } satisfies RefreshResponse));
    } else {
      void handleAuth(msg.type).then(sendResponse);
    }
    return true; // aszinkron válasz
  });

  browser.notifications.onClicked.addListener((notificationId) => {
    const login = loginFromNotificationId(notificationId);
    if (!login) return;
    void openChannel(login);
    void browser.notifications.clear(notificationId);
  });

  // Biztonsági háló: ha az alarm valamiért elveszett (pl. bővítmény-frissítés), pótoljuk.
  void ensureAlarm();
});
