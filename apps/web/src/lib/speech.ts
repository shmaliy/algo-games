import { i18n, SPEECH_LANG } from './i18n.svelte.ts';

/**
 * Voice for the toddlers' track. The plan is pre-recorded phrases, one file per phrase;
 * until they exist, phrases are spoken by the browser's voice for the chosen language. Each phrase has a stable key
 * so a recording can replace it later at /voice/<lang>/<key>.mp3 without touching game code.
 */
let enabled = true;

export function setVoice(on: boolean) {
  enabled = on;
  if (!on) speechSynthesis?.cancel();
}

export function say(key: string, text: string) {
  if (!enabled || typeof speechSynthesis === 'undefined') return;
  void key;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = SPEECH_LANG[i18n.lang];
  u.rate = 0.95;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(i18n.lang));
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}
