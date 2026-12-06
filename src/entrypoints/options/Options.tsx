import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { browser } from 'wxt/browser';
import type { FollowsResponse } from '@/lib/messages';
import { getSoundLibrary, SoundValidationError, type SoundInfo } from '@/lib/sounds/library';
import { playSound, stopSound } from '@/lib/sounds/player';
import {
  BUILTIN_SOUNDS,
  DEFAULT_SOUND_SETTINGS,
  normalizeSoundSettings,
  soundSettingsItem,
  withChannelRule,
  type SoundSettings,
} from '@/lib/sounds/settings';
import { followedChannelsItem, type FollowedChannelsCache } from '@/lib/storage';
import type { FollowedChannel } from '@/lib/types';

/**
 * Visszaváltáskor (fülváltás, ablakfókusz) ennél régebbi listát újrakérünk – így egy
 * közben követett streamer is megjelenik, de a gyors oda-vissza kattintgatás nem terheli a Twitch API-t.
 */
const FOLLOWS_REFOCUS_AGE_MS = 15_000;

interface Row {
  login: string;
  name: string;
  profileImageUrl: string;
  /** Már nem követett, de van mentett hangbeállítása. */
  unfollowed: boolean;
}

export default function Options() {
  const library = getSoundLibrary();
  const [settings, setSettings] = useState<SoundSettings>(DEFAULT_SOUND_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [sounds, setSounds] = useState<SoundInfo[]>([]);
  const [follows, setFollows] = useState<FollowedChannelsCache>({ channels: [], fetchedAt: null });
  const [followsState, setFollowsState] = useState<{ busy: boolean; error: string | null }>({
    busy: false,
    error: null,
  });
  const [filter, setFilter] = useState('');
  const [onlySound, setOnlySound] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // --- Betöltés és élő szinkron (pl. két nyitott beállítás-fül) ---
  useEffect(() => {
    // Ha a figyelő már frissebb értéket hozott, a később visszaérkező kezdeti olvasás nem írhatja felül.
    let settingsChanged = false;
    let followsChanged = false;
    void soundSettingsItem.getValue().then((v) => {
      if (!settingsChanged) setSettings(normalizeSoundSettings(v));
      setLoaded(true);
    });
    void followedChannelsItem.getValue().then((v) => {
      if (!followsChanged) setFollows(v);
    });
    const unwatchSettings = soundSettingsItem.watch((v) => {
      settingsChanged = true;
      setSettings(normalizeSoundSettings(v));
    });
    const unwatchFollows = followedChannelsItem.watch((v) => {
      followsChanged = true;
      if (v) setFollows(v);
    });
    return () => {
      unwatchSettings();
      unwatchFollows();
      stopSound();
    };
  }, []);

  const reloadSounds = useCallback(() => library.list().then(setSounds), [library]);
  useEffect(() => void reloadSounds(), [reloadSounds]);

  const followsInFlight = useRef<Promise<void> | null>(null);
  const refreshFollows = useCallback(() => {
    // Ha már fut egy lekérés (pl. fókusz és láthatóság egyszerre jelez), ahhoz csatlakozunk.
    followsInFlight.current ??= fetchFollows().finally(() => {
      followsInFlight.current = null;
    });
    return followsInFlight.current;
  }, []);

  async function fetchFollows() {
    setFollowsState({ busy: true, error: null });
    try {
      const res = (await browser.runtime.sendMessage({ type: 'refresh-follows' })) as FollowsResponse;
      setFollowsState({
        busy: false,
        error: res.ok
          ? null
          : res.unauthenticated
            ? 'Jelentkezz be a bővítmény ablakában a Twitch-fiókoddal a követett csatornák listájához.'
            : res.error,
      });
    } catch (err) {
      setFollowsState({ busy: false, error: String(err) });
    }
  }

  // Megnyitáskor mindig friss lista (a tárolt addig is látszik), visszaváltáskor pedig, ha már nem friss.
  useEffect(() => {
    void refreshFollows();
    const onReturn = () => {
      if (document.visibilityState !== 'visible') return;
      void followedChannelsItem.getValue().then((cache) => {
        if (!cache.fetchedAt || Date.now() - cache.fetchedAt > FOLLOWS_REFOCUS_AGE_MS) void refreshFollows();
      });
    };
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onReturn);
    return () => {
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('focus', onReturn);
    };
  }, [refreshFollows]);

  // --- Mentés ---
  const update = useCallback((next: SoundSettings) => {
    setSettings(next);
    void soundSettingsItem.setValue(next);
  }, []);

  const preview = useCallback(
    (soundId: string) => {
      void playSound(library, soundId, settings.volume).catch((err: unknown) =>
        setMessage({ tone: 'error', text: `A hang nem játszható le: ${String(err)}` }),
      );
    },
    [library, settings.volume],
  );

  // --- Saját hangok ---
  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    const added: string[] = [];
    for (const file of Array.from(files)) {
      try {
        const info = await library.add(file);
        added.push(info.name);
      } catch (err) {
        const text = err instanceof SoundValidationError ? err.message : `Hiba: ${String(err)}`;
        setMessage({ tone: 'error', text });
      }
    }
    if (added.length) setMessage({ tone: 'ok', text: `Hozzáadva: ${added.join(', ')}` });
    if (fileInput.current) fileInput.current.value = '';
    await reloadSounds();
  }

  async function removeSound(sound: SoundInfo) {
    if (!confirm(`Törlöd a(z) „${sound.name}” hangot?`)) return;
    await library.remove(sound.id);
    // Ahol ez volt kiválasztva, ott az alapértelmezett hang lép a helyére.
    let next = settings;
    for (const [login, rule] of Object.entries(settings.channels)) {
      if (rule.soundId === sound.id) next = withChannelRule(next, login, { soundId: undefined });
    }
    if (next.defaultSoundId === sound.id) next = { ...next, defaultSoundId: DEFAULT_SOUND_SETTINGS.defaultSoundId };
    if (next !== settings) update(next);
    await reloadSounds();
  }

  async function renameSound(sound: SoundInfo) {
    const name = prompt('Új név:', sound.name);
    if (name === null) return;
    await library.rename(sound.id, name);
    await reloadSounds();
  }

  // --- Streamerlista ---
  const rows = useMemo<Row[]>(() => {
    const byLogin = new Map<string, Row>();
    for (const c of follows.channels as FollowedChannel[]) {
      byLogin.set(c.login.toLowerCase(), {
        login: c.login.toLowerCase(),
        name: c.name,
        profileImageUrl: c.profileImageUrl,
        unfollowed: false,
      });
    }
    // Mentett beállítás, de már nem követed (vagy még nem jött meg a lista): így is kikapcsolható.
    for (const login of Object.keys(settings.channels)) {
      if (!byLogin.has(login)) byLogin.set(login, { login, name: login, profileImageUrl: '', unfollowed: true });
    }
    return [...byLogin.values()].sort((a, b) => a.name.localeCompare(b.name, 'hu', { sensitivity: 'base' }));
  }, [follows.channels, settings.channels]);

  const needle = filter.trim().toLowerCase();
  const visible = rows.filter(
    (r) =>
      (!needle || r.name.toLowerCase().includes(needle) || r.login.includes(needle)) &&
      (!onlySound || settings.channels[r.login]?.sound),
  );
  const soundCount = rows.filter((r) => settings.channels[r.login]?.sound).length;

  function setAllVisible(sound: boolean) {
    let next = settings;
    for (const r of visible) next = withChannelRule(next, r.login, { sound });
    update(next);
  }

  const soundOptions = (
    <>
      <optgroup label="Beépített">
        {BUILTIN_SOUNDS.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </optgroup>
      {sounds.length > 0 && (
        <optgroup label="Saját">
          {sounds.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </optgroup>
      )}
    </>
  );

  if (!loaded) return <div className="page muted">Betöltés…</div>;

  return (
    <div className="page">
      <header className="page__header">
        <h1>Beállítások</h1>
        <p className="muted">
          Alapból minden értesítés <strong>néma</strong> felugró ablak. Lent kiválaszthatod, melyik streamernél
          szóljon hang is, amikor élő adásba kezd.
        </p>
      </header>

      {message && (
        <div className={`banner${message.tone === 'error' ? ' banner--error' : ' banner--ok'}`} role="status">
          {message.text}
          <button type="button" className="banner__close" onClick={() => setMessage(null)} aria-label="Bezárás">
            ×
          </button>
        </div>
      )}

      <section className="panel">
        <h2>Hangértesítés</h2>
        <label className="row">
          <input
            type="checkbox"
            checked={settings.enabled}
            onChange={(e) => update({ ...settings, enabled: e.target.checked })}
          />
          <span>
            Hang engedélyezése
            <span className="muted"> – kikapcsolva egyik streamernél sem szól hang</span>
          </span>
        </label>
        <div className="row">
          <span className="row__label">Hangerő</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.volume * 100)}
            onChange={(e) => update({ ...settings, volume: Number(e.target.value) / 100 })}
            aria-label="Hangerő"
          />
          <span className="muted tabular">{Math.round(settings.volume * 100)}%</span>
        </div>
        <div className="row">
          <span className="row__label">Alapértelmezett hang</span>
          <select
            value={settings.defaultSoundId}
            onChange={(e) => update({ ...settings, defaultSoundId: e.target.value })}
            aria-label="Alapértelmezett hang"
          >
            {soundOptions}
          </select>
          <button type="button" className="btn" onClick={() => preview(settings.defaultSoundId)}>
            ▶ Meghallgatás
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="panel__head">
          <h2>Saját hangok</h2>
          <button type="button" className="btn btn--accent" onClick={() => fileInput.current?.click()}>
            Tallózás…
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.opus,.m4a,.aac,.flac,.webm"
            multiple
            hidden
            onChange={(e) => void addFiles(e.target.files)}
            data-testid="sound-file-input"
          />
        </div>
        <p className="muted small">
          MP3, WAV, OGG, M4A… legfeljebb 5 MB-os fájlok. A hangok csak ebben a böngészőben, a bővítmény saját
          tárolójában maradnak.
        </p>
        {sounds.length === 0 ? (
          <p className="muted">Még nincs saját hangod.</p>
        ) : (
          <ul className="sounds">
            {sounds.map((s) => (
              <li key={s.id} className="sounds__item">
                <span className="sounds__name">{s.name}</span>
                <span className="muted small">{(s.size / 1024).toFixed(0)} KB</span>
                <button type="button" className="btn" onClick={() => preview(s.id)} aria-label={`${s.name} lejátszása`}>
                  ▶
                </button>
                <button type="button" className="btn" onClick={() => void renameSound(s)}>
                  Átnevezés
                </button>
                <button type="button" className="btn btn--danger" onClick={() => void removeSound(s)}>
                  Törlés
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <div className="panel__head">
          <h2>
            Streamerek <span className="muted small">– {soundCount} streamernél szól hang</span>
          </h2>
          <button type="button" className="btn" onClick={() => void refreshFollows()} disabled={followsState.busy}>
            {followsState.busy ? 'Frissítés…' : '↻ Lista frissítése'}
          </button>
        </div>
        {followsState.error && <div className="banner banner--error">{followsState.error}</div>}
        {!settings.enabled && (
          <div className="banner">A hang ki van kapcsolva fent, így most egyik streamernél sem szól.</div>
        )}
        <div className="toolbar">
          <input
            type="search"
            placeholder="Keresés név szerint…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Streamer keresése"
          />
          <label className="row row--tight">
            <input type="checkbox" checked={onlySound} onChange={(e) => setOnlySound(e.target.checked)} />
            Csak a hangosak
          </label>
          <button type="button" className="btn" onClick={() => setAllVisible(true)} disabled={!visible.length}>
            Mind be
          </button>
          <button type="button" className="btn" onClick={() => setAllVisible(false)} disabled={!visible.length}>
            Mind ki
          </button>
        </div>

        {rows.length === 0 ? (
          <p className="muted">{followsState.busy ? 'Követett csatornák betöltése…' : 'Nincs követett csatorna.'}</p>
        ) : (
          <ul className="channels">
            {visible.map((r) => {
              const rule = settings.channels[r.login];
              const on = rule?.sound === true;
              return (
                <li key={r.login} className={`channel${on ? ' is-on' : ''}`}>
                  <label className="channel__main">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={(e) => update(withChannelRule(settings, r.login, { sound: e.target.checked }))}
                      aria-label={`Hang: ${r.name}`}
                    />
                    {r.profileImageUrl ? (
                      <img className="channel__avatar" src={r.profileImageUrl} alt="" />
                    ) : (
                      <span className="channel__avatar channel__avatar--empty" aria-hidden />
                    )}
                    <span className="channel__name">
                      {r.name}
                      {r.unfollowed && <span className="muted small"> (nem a követett listából)</span>}
                    </span>
                  </label>
                  <select
                    value={rule?.soundId ?? ''}
                    disabled={!on}
                    onChange={(e) =>
                      update(withChannelRule(settings, r.login, { soundId: e.target.value || undefined }))
                    }
                    aria-label={`Hang kiválasztása: ${r.name}`}
                  >
                    <option value="">Alapértelmezett</option>
                    {soundOptions}
                  </select>
                  <button
                    type="button"
                    className="btn"
                    disabled={!on}
                    onClick={() => preview(rule?.soundId ?? settings.defaultSoundId)}
                    aria-label={`${r.name} hangjának meghallgatása`}
                  >
                    ▶
                  </button>
                </li>
              );
            })}
            {visible.length === 0 && <li className="muted">Nincs találat.</li>}
          </ul>
        )}
      </section>
    </div>
  );
}
