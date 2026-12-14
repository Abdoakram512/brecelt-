import { Howl, Howler } from 'howler';
import { AUDIO, type AudioCode, type FileCode } from '../content/assets';
import { SYNTH, isSynth } from './synth';

/**
 * Sound layer: the bracelet's own sounds are synthesised live (core/synth.ts); the voice,
 * the music and the two places (kitchen, schoolyard) are ElevenLabs files played with Howler. Off by default — the site is
 * fully understandable without it. The on/off choice is remembered per browser.
 */

const STORAGE_KEY = 'smart-bracelet:sound';
const MUSIC: FileCode = 'A12';
const AMBIENCE: FileCode[] = ['A13', 'A14'];
const AMBIENCE_VOLUME = 0.55;
const MUSIC_VOLUME = 0.26;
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
const howls = new Map<FileCode, Howl>();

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

function getHowl(code: FileCode): Howl {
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
  if (isSynth(code)) {
    getHowl(MUSIC); // makes sure Howler's context and master gain exist
    SYNTH[code]();
    return;
  }
  getHowl(code).play();
}

/** Stop a sound that may still be playing (e.g. the mother's call when its chapter ends). */
export function stopSound(code: FileCode): void {
  const howl = howls.get(code);
  if (howl?.playing()) howl.fade(howl.volume(), 0, 300).once('fade', () => howl.stop().volume(UI_VOLUME));
}

/** Play `code` only if it isn't already playing (for sounds tied to a chapter, not a tap). */
export function ensurePlaying(code: FileCode): void {
  if (!enabled) return;
  const howl = getHowl(code);
  if (!howl.playing()) {
    howl.volume(UI_VOLUME);
    howl.play();
  }
}

/**
 * Hearing loss, made audible: a low-pass filter on everything the site plays.
 * 0 = clear, 1 = almost nothing left but a dull hum. Driven by the scroll in the «call» chapter.
 */
let muffleNode: BiquadFilterNode | null = null;

function muffleFilter(): BiquadFilterNode | null {
  if (muffleNode) return muffleNode;
  const ctx = Howler.ctx;
  const master = (Howler as unknown as { masterGain?: GainNode }).masterGain;
  if (!ctx || !master) return null;
  muffleNode = ctx.createBiquadFilter();
  muffleNode.type = 'lowpass';
  muffleNode.frequency.value = 18000;
  muffleNode.Q.value = 0.8;
  master.disconnect();
  master.connect(muffleNode);
  muffleNode.connect(ctx.destination);
  return muffleNode;
}

export function setMuffle(amount: number): void {
  if (!enabled) return;
  const f = muffleFilter();
  if (!f || !Howler.ctx) return;
  const a = Math.min(1, Math.max(0, amount));
  const hz = 18000 * Math.pow(180 / 18000, a); // log sweep: 18 kHz → 180 Hz
  f.frequency.setTargetAtTime(hz, Howler.ctx.currentTime, 0.08);
}

/**
 * Where the visitor is, by ear: the kitchen's room tone around the home scenes, the schoolyard
 * in the town. 0..1 each, set every frame from the scroll; the muffle filter still applies.
 */
const ambienceLevel: Record<string, number> = { A13: -1, A14: -1 };
export function setAmbience(kitchen: number, town: number): void {
  if (!enabled) return;
  const want: Record<string, number> = { A13: kitchen, A14: town };
  for (const c of AMBIENCE) {
    const v = Math.round(Math.min(1, Math.max(0, want[c] ?? 0)) * 50) / 50;
    if (v === ambienceLevel[c]) continue;
    ambienceLevel[c] = v;
    howls.get(c)?.volume(v * AMBIENCE_VOLUME);
  }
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
    (Object.keys(AUDIO) as FileCode[]).forEach((c) => c !== MUSIC && getHowl(c));
    startMusic();
    AMBIENCE.forEach((c) => {
      const h = getHowl(c);
      h.volume(0);
      if (!h.playing()) h.play();
    });
  } else {
    stopMusic();
    AMBIENCE.forEach((c) => howls.get(c)?.pause());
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
