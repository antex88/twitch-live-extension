/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly WXT_TWITCH_CLIENT_ID?: string;
  readonly WXT_USE_MOCK?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
