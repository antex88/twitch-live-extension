# Twitch Live Figyelő (Chrome-bővítmény)

WXT + React + TypeScript, Chrome Manifest V3. Figyeli a követett Twitch-streamereket,
értesít, ha valaki élő adásba kezd, és a popupban listázza az épp élő csatornákat.

> Client ID nélkül mock adatokkal működik; `.env`-ben megadott Client ID-val a valódi Twitch-fiókodhoz kapcsolódik.

## Parancsok

| Parancs | Leírás |
| --- | --- |
| `npm run dev` | Fejlesztői build figyeléssel (`.output/chrome-mv3-dev`) |
| `npm run build` | Éles build (`.output/chrome-mv3`), majd automatikus másolás ide: `~/Downloads/twitch-live-extension-chrome` |
| `npm run export` | Csak a másolás a Letöltések mappába |
| `npm test` / `npm run test:watch` | Vitest tesztek |
| `npm run compile` | TypeScript típusellenőrzés |
| `npm run zip` | Csomag készítése Chrome Web Store-hoz |
| `npm run icons` | Ikonok újragenerálása (`public/icon`) |

## Betöltés Chrome-ba

A Flatpakként telepített Chrome sandboxa nem látja a `~/projects` mappát, ezért a build
automatikusan a `~/Downloads/twitch-live-extension-chrome` mappába is átmásolódik.

1. `npm run build`
2. `chrome://extensions` → **Fejlesztői mód** be
3. **Kicsomagolt bővítmény betöltése** → `~/Downloads/twitch-live-extension-chrome`
4. Későbbi build után: ↻ (frissítés) a bővítmény kártyáján

## Felépítés

```
src/
  entrypoints/
    background.ts          Service Worker: alarm (1 perc), üzenetek, értesítés-kattintás
    popup/                 React popup (App, components/, hooks/useLiveStreams)
  lib/
    types.ts               Saját adatmodell (LiveStream, LiveSnapshot)
    auth/                  Twitch OAuth (PKCE), munkamenet és tokenkezelés
    live-checker.ts        Egy ellenőrzési kör: lekérés → diff → értesítés → mentés
    live-diff.ts           Tiszta függvény: kiről kell értesíteni (deduplikálás stream id alapján)
    storage.ts             chrome.storage elemek (WXT storage)
    notifications.ts       Chrome értesítések (kép data URL-ként)
    streams/               Adatforrások: mock-provider, twitch-provider (Helix), provider-interfész
    twitch/                Helix típusok, mapper, thumbnail/csatorna URL-ek
public/icon/               Bővítmény ikonok
tests/                     Vitest setup és fixture-ök
```

## Twitch-bejelentkezés beállítása

1. A Twitch-fiókodon legyen bekapcsolva a kétlépcsős azonosítás (ez kell az alkalmazás-regisztrációhoz).
2. https://dev.twitch.tv/console/apps → **Register Your Application**
   - **Name:** bármilyen egyedi név (a „Twitch” szó nem szerepelhet benne)
   - **OAuth Redirect URLs:** `https://jgiecikhmhbgldnfggfafncanbpogjki.chromiumapp.org/`
   - **Category:** Browser Extension
   - **Client Type:** **Public**
3. Másold a **Client ID**-t: `cp .env.example .env`, majd `WXT_TWITCH_CLIENT_ID=...`
4. `npm run build`, majd a popupban **Bejelentkezés Twitch-csel**.

A bővítmény ID-ja a `wxt.config.ts`-ben lévő publikus kulcs miatt mindig
`jgiecikhmhbgldnfggfafncanbpogjki`, így az átirányítási URL sem változik.

### Hogyan működik

- OAuth 2.0 Authorization Code + **PKCE** (S256), nyilvános kliens: **client secret nincs és nem is kell**.
- `chrome.identity.launchWebAuthFlow` nyitja meg a Twitch bejelentkezési oldalát; a `state` paraméter véd a CSRF ellen.
- Scope: csak `user:read:follows`.
- A tokenek a `chrome.storage.local`-ban vannak (weboldalak nem érik el). Lejárat előtt automatikus frissítés
  (az egyszer használatos refresh tokenek miatt sorosítva), óránkénti `/oauth2/validate`,
  kijelentkezéskor `/oauth2/revoke`.
- Be- és kijelentkezéskor az élő-állapot alaphelyzetbe áll, így nem jön értesítés-áradat.

## Mock mód

Ha nincs Client ID (vagy `WXT_USE_MOCK=true`), mock adatok jelennek meg.
A `turbo_teknos` mock streamer páros percekben él, páratlanban nem – így ellenőrizhető
az értesítés és a lista automatikus frissülése. Az első ellenőrzés csak alapállapotot rögzít
(nem küld értesítést a már futó adásokról). A mock adatok: `src/lib/streams/mock-seeds.json`,
bélyegképek: `npm run mock-images`.

## Biztonság

- Client secret soha nem kerül a bővítménybe (nyilvános kliens + PKCE).
- A Client ID publikus azonosító, de a `.env`-ben van, ami nem kerül verziókezelésbe.
- A manifestben lévő `key` publikus kulcs, nem titok.
