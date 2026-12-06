import { browser } from 'wxt/browser';
import { getSoundLibrary } from '@/lib/sounds/library';
import { isPlaySoundMessage, playSound } from '@/lib/sounds/player';

browser.runtime.onMessage.addListener((msg) => {
  if (!isPlaySoundMessage(msg)) return; // a popup/beállítások üzenetei nem nekünk szólnak
  void playSound(getSoundLibrary(), msg.soundId, msg.volume).catch((error: unknown) => {
    console.warn('Az értesítési hang nem játszható le:', error);
  });
});
