import { Howl, Howler } from 'howler';
import { AUDIO, type AudioCode } from '../content/assets';

/**
 * Sound layer (ElevenLabs files played with Howler). Off by default — the site is
 * fully understandable without it. The on/off choice is remembered per browser.
 */

const STORAGE_KEY = 'smart-bracelet:sound';
const MUSIC: AudioCode = 'A12';
const MUSIC_VOLUME = 0.18;
const UI_VOLUME = 0.7;

function readStored(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

function writeStored(on: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    /* storage unavailable (private mode, sandbox) — keep the choice in memory only */
  }
}

let enabled = typeof window !== 'undefined' ? readStored() : false;
const listeners = new Set<(on: boolean) => void>();
const howls = new Map<AudioCode, Howl>();

/** A tiny silent WAV, used whenever a file is missing or fails to load. */
const SILENT_WAV = (() => {
  const samples = 800; // 0.1s at 8 kHz, 8-bit mono
  const bytes = new Uint8Array(44 + samples);
  const view = new DataView(bytes.buffer);
  const ascii = (o: number, s: string) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + samples, true);
  ascii(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, 8000, true);
  view.setUint32(28, 8000, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  ascii(36, 'data');
  view.setUint32(40, samples, true);
  bytes.fill(128, 44); // 8-bit silence is the midpoint
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return `data:audio/wav;base64,${btoa(bin)}`;
})();

function silentHowl(loop: boolean): Howl {
  return new Howl({ src: [SILENT_WAV], format: ['wav'], loop, volume: 0 });
}

function getHowl(code: AudioCode): Howl {
  const existing = howls.get(code);
  if (existing) return existing;
  const asset = AUDIO[code];
  const isMusic = code === MUSIC;
  const howl = new Howl({
    src: [asset.webm, asset.mp3],
    format: ['webm', 'mp3'],
    loop: asset.loop === true,
    volume: isMusic ? MUSIC_VOLUME : UI_VOLUME,
    preload: true,
    onloaderror: () => {
      // Missing file → swap in silence so nothing downstream breaks.
      const wasPlaying = howl.playing();
      howl.unload();
      const silent = silentHowl(asset.loop === true);
      howls.set(code, silent);
      if (wasPlaying) silent.play();
    },
  });
  howls.set(code, howl);
  return howl;
}

/** Play a sound — does nothing at all while sound is off. */
export function playSound(code: AudioCode): void {
  if (!enabled) return;
  const howl = getHowl(code);
  howl.play();
}

function startMusic(): void {
  const howl = getHowl(MUSIC);
  if (!howl.playing()) {
    howl.volume(0);
    howl.play();
    howl.fade(0, MUSIC_VOLUME, 1200);
  }
}

function stopMusic(): void {
  howls.get(MUSIC)?.pause();
}

export function isSoundOn(): boolean {
  return enabled;
}

export function setSoundOn(on: boolean): void {
  enabled = on;
  writeStored(on);
  Howler.mute(!on);
  if (on) {
    // Warm up the short UI sounds so the first tap is in sync with its pulse.
    (Object.keys(AUDIO) as AudioCode[]).forEach((c) => c !== MUSIC && getHowl(c));
    startMusic();
  } else {
    stopMusic();
  }
  listeners.forEach((fn) => fn(on));
}

export function toggleSound(): void {
  setSoundOn(!enabled);
}

export function onSoundChange(fn: (on: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Browsers only allow audio after a user gesture, so a remembered "on" is
 * resumed on the visitor's first tap rather than on page load.
 */
export function resumeSoundOnFirstGesture(): void {
  if (!enabled || typeof window === 'undefined') return;
  Howler.mute(true);
  const resume = () => {
    window.removeEventListener('pointerdown', resume);
    window.removeEventListener('keydown', resume);
    if (enabled) setSoundOn(true);
  };
  window.addEventListener('pointerdown', resume, { once: true });
  window.addEventListener('keydown', resume, { once: true });
}
