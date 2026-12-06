import { afterEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { makeStream } from '../../tests/fixtures';
import {
  loginFromNotificationId,
  NOTIFICATION_AUTO_CLOSE_MS,
  notificationIdFor,
  showLiveNotification,
} from './notifications';

describe('notification id', () => {
  it('oda-vissza alakítható, így kattintáskor a csatorna azonosítható', () => {
    const id = notificationIdFor(makeStream({ id: '123', userLogin: 'pixelpilota' }));
    expect(id).toBe('live:pixelpilota:123');
    expect(loginFromNotificationId(id)).toBe('pixelpilota');
  });

  it('idegen értesítés-id esetén null', () => {
    expect(loginFromNotificationId('valami-mas')).toBeNull();
  });
});

describe('showLiveNotification', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('5 másodperc után magától bezárja az értesítést', async () => {
    vi.useFakeTimers();
    const create = vi.spyOn(browser.notifications, 'create').mockResolvedValue('x' as never);
    const clear = vi.spyOn(browser.notifications, 'clear').mockResolvedValue(true as never);
    const stream = makeStream({ id: '9', userLogin: 'valaki' });

    await showLiveNotification(stream);

    expect(create).toHaveBeenCalledWith(
      'live:valaki:9',
      expect.objectContaining({ requireInteraction: false, silent: true }),
    );
    vi.advanceTimersByTime(NOTIFICATION_AUTO_CLOSE_MS - 1);
    expect(clear).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(clear).toHaveBeenCalledWith('live:valaki:9');
  });
});
