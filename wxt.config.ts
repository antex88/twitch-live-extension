import { defineConfig } from 'wxt';

/**
 * A bővítmény publikus kulcsa: ettől lesz az ID mindig ugyanaz
 * (jgiecikhmhbgldnfggfafncanbpogjki), így a Twitch OAuth átirányítási URL-je
 * – https://jgiecikhmhbgldnfggfafncanbpogjki.chromiumapp.org/ – nem változik.
 * Ez publikus adat, nem titok.
 */
const EXTENSION_PUBLIC_KEY =
  'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAnYu6U80CIWBL04z0YMR1yK3FfIfujZg84vypP+bRD+OqH2DbRSwtML3CKivOp2i632DnehWyn0eexlY+JjEM+c/yEqoA6qCB2+uFW3/JTLm6X+tRnYXaw8G/ax2LaNfdTPQqffwPb3Ud1VaUiy2bCS3v9XxbGLfwkL0xW53lj8pgp/k/B1MaXtNMX0uf/0gtYpM1X9f0aUhc19Z551jD0YgpOphACNFwHkQunQgabjfDlWJ9Xo8qOT89SHsec4g7MnFME5/WtFla+nMuJ33LdUnSUDCpbF/LXqSMLVR7V9zrfxFT++dlRfR/hzh828fVJh8tm+PUUHT4Dwv49QjIcwIDAQAB';

// Lásd: https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifestVersion: 3,
  manifest: {
    name: 'Twitch Live Figyelő',
    description:
      'Értesít, ha egy általad követett Twitch-streamer élő adásba kezd, és listázza az épp élő csatornákat.',
    key: EXTENSION_PUBLIC_KEY,
    // offscreen: az értesítési hangot egy rejtett dokumentum játssza le (a Service Workerben nincs hang).
    permissions: ['alarms', 'storage', 'notifications', 'identity', 'offscreen'],
    host_permissions: [
      // Helix API
      'https://api.twitch.tv/*',
      // OAuth token-végpontok (csere, frissítés, ellenőrzés, visszavonás)
      'https://id.twitch.tv/*',
      // Profilképek és stream-thumbnailek
      'https://static-cdn.jtvnw.net/*',
    ],
    action: {
      default_title: 'Élő követett streamerek',
    },
  },
});
