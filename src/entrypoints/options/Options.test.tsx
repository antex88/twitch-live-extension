// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createMemoryBackend, createSoundLibrary } from '@/lib/sounds/library';
import { soundSettingsItem } from '@/lib/sounds/settings';
import { browser } from 'wxt/browser';
import { followedChannelsItem } from '@/lib/storage';

// A jsdom-ban nincs IndexedDB: memóriás hangtár.
const library = createSoundLibrary(createMemoryBackend(), () => 'uj');
vi.mock('@/lib/sounds/library', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/sounds/library')>()),
  getSoundLibrary: () => library,
}));

const { default: Options } = await import('./Options');

/** A háttér válaszát utánozzuk: a „refresh-follows” üzenet a tárolt listát adja vissza. */
function backendReturnsStored() {
  return vi.spyOn(browser.runtime, 'sendMessage').mockImplementation((async () => ({
    ok: true,
    channels: (await followedChannelsItem.getValue()).channels,
  })) as never);
}

async function seedFollows() {
  backendReturnsStored();
  await followedChannelsItem.setValue({
    // Friss lista: megnyitáskor nem kér újat a háttértől.
    fetchedAt: Date.now(),
    channels: [
      { id: '1', login: 'pixelpilota', name: 'PixelPilota', profileImageUrl: '' },
      { id: '2', login: 'kodkovacs', name: 'KodKovacs', profileImageUrl: '' },
    ],
  });
}

describe('Beállítások oldal', () => {
  it('listázza a követett streamereket, alapból mindegyik néma', async () => {
    await seedFollows();
    render(<Options />);
    const box = await screen.findByRole('checkbox', { name: 'Hang: PixelPilota' });
    expect(box).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Hang: KodKovacs' })).not.toBeChecked();
    expect(screen.getByRole('combobox', { name: 'Hang kiválasztása: PixelPilota' })).toBeDisabled();
  });

  it('a bejelölés és a hangválasztás elmentődik', async () => {
    await seedFollows();
    render(<Options />);
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Hang: PixelPilota' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Hang kiválasztása: PixelPilota' }), {
      target: { value: 'builtin:bell' },
    });
    await waitFor(async () =>
      expect((await soundSettingsItem.getValue()).channels).toEqual({
        pixelpilota: { sound: true, soundId: 'builtin:bell' },
      }),
    );
    expect(screen.getByText(/1 streamernél szól hang/)).toBeInTheDocument();
  });

  it('a keresés szűri a listát', async () => {
    await seedFollows();
    render(<Options />);
    fireEvent.change(await screen.findByRole('searchbox', { name: 'Streamer keresése' }), {
      target: { value: 'kod' },
    });
    expect(screen.queryByRole('checkbox', { name: 'Hang: PixelPilota' })).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Hang: KodKovacs' })).toBeInTheDocument();
  });

  it('megnyitáskor és visszaváltáskor frissíti a követett listát, így az új követés is megjelenik', async () => {
    await seedFollows();
    const send = vi.spyOn(browser.runtime, 'sendMessage').mockImplementation((async () => {
      // A háttér ilyenkor a friss Twitch-listát menti el – benne az épp követett új streamerrel.
      await followedChannelsItem.setValue({
        fetchedAt: Date.now(),
        channels: [{ id: '9', login: 'ujstreamer', name: 'UjStreamer', profileImageUrl: '' }],
      });
      return { ok: true, channels: [] };
    }) as never);
    render(<Options />);
    expect(await screen.findByRole('checkbox', { name: 'Hang: UjStreamer' })).toBeInTheDocument();
    expect(send).toHaveBeenCalledWith({ type: 'refresh-follows' });

    // Visszaváltás a fülre: friss listánál (15 mp-en belül) nem kér újat.
    send.mockClear();
    window.dispatchEvent(new Event('focus'));
    await new Promise((r) => setTimeout(r, 0));
    expect(send).not.toHaveBeenCalled();
    // Régi listánál igen.
    await followedChannelsItem.setValue({ ...(await followedChannelsItem.getValue()), fetchedAt: 0 });
    window.dispatchEvent(new Event('focus'));
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  });

  it('tallózott hangfájl bekerül a saját hangok közé és választható', async () => {
    await seedFollows();
    render(<Options />);
    const input = await screen.findByTestId('sound-file-input');
    const file = new File([new Uint8Array(100)], 'riaszto.mp3', { type: 'audio/mpeg' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByText('Hozzáadva: riaszto')).toBeInTheDocument();
    const select = screen.getByRole('combobox', { name: 'Alapértelmezett hang' });
    expect(select.querySelector('option[value="custom:uj"]')).not.toBeNull();
  });
});
