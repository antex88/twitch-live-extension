// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { makeStream } from '../../../tests/fixtures';
import type { LiveStreamsState } from './hooks/useLiveStreams';
import type { TwitchAuthState } from './hooks/useTwitchAuth';

const state: LiveStreamsState = {
  snapshot: null,
  loading: false,
  refreshing: false,
  bridgeError: null,
  now: Date.now(),
  refresh: vi.fn(),
};

const auth: TwitchAuthState = {
  configured: true,
  user: null,
  busy: false,
  error: null,
  login: vi.fn(),
  logout: vi.fn(),
};

vi.mock('./hooks/useLiveStreams', () => ({ useLiveStreams: () => state }));
vi.mock('./hooks/useTwitchAuth', () => ({ useTwitchAuth: () => auth }));

const { default: App } = await import('./App');

describe('App', () => {
  it('üres állapotot mutat, ha senki sem él', () => {
    state.snapshot = { streams: [], lastCheckedAt: Date.now(), status: 'mock', error: null };
    render(<App />);
    expect(screen.getByText('Jelenleg egyik követett streamer sem élő.')).toBeInTheDocument();
    expect(screen.getByText('Mock adatok')).toBeInTheDocument();
  });

  it('kártyákat mutat az élő streamekhez', () => {
    state.snapshot = {
      streams: [makeStream({ id: '1', userName: 'Egy' }), makeStream({ id: '2', userName: 'Ketto' })],
      lastCheckedAt: Date.now(),
      status: 'connected',
      error: null,
    };
    render(<App />);
    expect(screen.getAllByRole('link')).toHaveLength(2);
    expect(screen.getByText('Twitch csatlakoztatva')).toBeInTheDocument();
  });

  it('hibát és újrapróbálás gombot mutat, ha nincs adat', () => {
    state.snapshot = { streams: [], lastCheckedAt: null, status: 'error', error: 'HTTP 500' };
    render(<App />);
    expect(screen.getByRole('alert')).toHaveTextContent('HTTP 500');
    expect(screen.getByRole('button', { name: 'Újrapróbálás' })).toBeInTheDocument();
  });

  it('bejelentkezés nélkül bejelentkezés gombot mutat, ami elindítja a folyamatot', () => {
    state.snapshot = { streams: [], lastCheckedAt: Date.now(), status: 'unauthenticated', error: null };
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Bejelentkezés Twitch-csel' }));
    expect(auth.login).toHaveBeenCalled();
  });

  it('bejelentkezve mutatja a fiókot és a kijelentkezés gombot', () => {
    state.snapshot = { streams: [], lastCheckedAt: Date.now(), status: 'connected', error: null };
    auth.user = { id: '1', login: 'en', displayName: 'EnNevem', profileImageUrl: '' };
    render(<App />);
    expect(screen.getByText('EnNevem')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Kijelentkezés' }));
    expect(auth.logout).toHaveBeenCalled();
    auth.user = null;
  });

  it('Client ID nélkül jelzi a mock módot', () => {
    state.snapshot = { streams: [], lastCheckedAt: Date.now(), status: 'mock', error: null };
    auth.configured = false;
    render(<App />);
    expect(screen.getByText(/nincs beállítva Twitch Client ID/)).toBeInTheDocument();
    auth.configured = true;
  });
});
