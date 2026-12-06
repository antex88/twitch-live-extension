# Twitch Live Watcher (Chrome extension)

A Chrome extension that keeps an eye on the Twitch channels you follow: it lists who is live
right now and sends a desktop notification when someone goes live.

Built with WXT + React + TypeScript, Chrome Manifest V3.

> The extension UI is currently in Hungarian.

## Features

- **Popup** with every followed channel that is live right now: stream thumbnail (16:9), profile picture,
  title, game/category, viewer count and uptime. Click a card to open the stream.
- **Desktop notifications** when a followed streamer goes live (with their profile picture). The notification
  disappears after 5 seconds, and you get only one per broadcast.
- **Notification sounds per streamer.** Popups are silent by default. On the settings page (⚙ in the popup,
  or *Extension options*) you tick the streamers whose go-live popup should also play a sound:
  - a list of every followed channel, with search, "only with sound", and select all / none;
  - three built-in sounds, or your own audio files (MP3, WAV, OGG, M4A…, up to 5 MB each) picked with *Browse…*;
  - a default sound, an optional sound per streamer, a volume slider and a master switch;
  - if several selected streamers go live at once, only one sound plays.
- **Badge** on the toolbar icon with the number of live followed channels.
- **Background checks** every minute (`chrome.alarms`), plus a refresh whenever the popup opens.
- **Twitch login** with OAuth 2.0 Authorization Code + PKCE. The extension requests a single read-only scope,
  `user:read:follows`, and needs no client secret.
- **Mock data source**, so the UI can be developed without a Twitch app.

## Install (prebuilt)

1. Download the latest `twitch-live-extension-*-chrome.zip` from
   [Releases](https://github.com/antex88/twitch-live-extension/releases).
2. Extract it into a new, empty folder.
3. Open `chrome://extensions`, then enable **Developer mode**.
4. Click **Load unpacked** and select the extracted folder (the one that contains `manifest.json`).
5. Pin the icon, open the popup and click the login button to sign in with Twitch.

The extension ID should be `jgiecikhmhbgldnfggfafncanbpogjki`.

## Development

| Command | Description |
| --- | --- |
| `npm run dev` | Development build with watch mode (`.output/chrome-mv3-dev`) |
| `npm run build` | Production build (`.output/chrome-mv3`), also copied to `~/Downloads/twitch-live-extension-chrome` |
| `npm run export` | Only copy the build to the Downloads folder |
| `npm test` / `npm run test:watch` | Vitest tests |
| `npm run compile` | TypeScript type check |
| `npm run zip` | Create a distributable zip |
| `npm run icons` | Regenerate the extension icons (`public/icon`) |
| `npm run mock-images` | Regenerate the mock stream thumbnails (`public/mock`) |

After building, load `.output/chrome-mv3` with **Load unpacked**. A Chrome installed as a Flatpak (e.g. on SteamOS)
can't see arbitrary folders, which is why `npm run build` also copies the extension to `~/Downloads`.

## Twitch setup (only for building it yourself)

You don't need to register anything to *use* a release build: any Twitch user can sign in.
To build with your own Twitch application:

1. Enable two-factor authentication on your Twitch account (Twitch requires it to register apps).
2. Go to https://dev.twitch.tv/console/apps and click **Register Your Application**:
   - **OAuth Redirect URLs:** `https://jgiecikhmhbgldnfggfafncanbpogjki.chromiumapp.org/`
   - **Category:** Browser Extension
   - **Client Type:** **Public**
3. Run `cp .env.example .env`, then set `WXT_TWITCH_CLIENT_ID=<your client id>` in `.env`.
4. Run `npm run build`.

The public key in `wxt.config.ts` pins the extension ID, so the redirect URL stays the same on every machine.
Without a Client ID (or with `WXT_USE_MOCK=true`), the extension runs on mock data.

## How it works

- `src/entrypoints/background.ts`: the service worker. It runs the 1-minute alarm, handles login and logout,
  updates the badge, and opens the channel when you click a notification.
- `src/lib/live-checker.ts`: one check cycle: fetch → diff → notify → persist. All state lives in
  `chrome.storage`, so it survives service worker restarts.
- `src/lib/live-diff.ts`: deduplicates by Helix stream ID (one notification per broadcast). The first check
  after install or login only records which channels are already live, so you don't get a flood of notifications.
- `src/lib/auth/`: PKCE login through `chrome.identity.launchWebAuthFlow`.
  - Tokens are refreshed before they expire. Refreshes are serialized, because a public client's refresh token
    can only be used once.
  - The token is validated every hour, as Twitch requires.
  - Logging out revokes the token.
- `src/lib/streams/`: interchangeable data sources: the Twitch Helix API (`GET /helix/streams/followed`) or mock data.
- `src/entrypoints/popup/`: the React popup (components and hooks).
- `src/entrypoints/options/`: the settings page (notification sounds and the streamer list).
- `src/lib/sounds/`: sound settings (`chrome.storage.local`, keyed by channel login), the library of your own
  sounds (the extension's IndexedDB) and playback.
  - System notifications are always created with `silent: true`. When a streamer has sound enabled, the
    extension plays it itself, so you never hear two sounds.
  - A service worker can't play audio, so the background opens a hidden offscreen document
    (`src/entrypoints/offscreen/`, permission `offscreen`) and sends it a `play-sound` message.
  - The followed-channel list comes from `GET /helix/channels/followed`, which needs the same
    `user:read:follows` scope, so no new login is needed.
  - The built-in sounds are synthesized by `npm run sounds` (`scripts/generate-sounds.mjs`), so there are no
    third-party audio files.

## Security

- No client secret anywhere: the extension is a public client and uses PKCE.
- The Client ID is a public identifier. It is read from `.env`, which isn't committed.
- The `key` in the manifest is a public key, not a secret.
- Tokens are stored in `chrome.storage.local`, which web pages can't access.
- Your own sound files stay in the extension's local IndexedDB and are never uploaded anywhere.

## License

No license has been chosen yet, so all rights are reserved by the author.
