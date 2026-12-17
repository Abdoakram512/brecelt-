import { Howl, Howler } from 'howler';
import { AUDIO, type AudioCode, type FileCode } from '../content/assets';
import { SYNTH, isSynth } from './synth';

/**
 * Sound layer: all voice, SFX, music and room ambience are ElevenLabs files played with Howler
 * (with WebAudio synth fallback if a clip fails to load). Off by default — the site is
 * fully understandable without it. Includes live low-pass muffling and smooth voice ducking.
 */

const STORAGE_KEY = 'smart-bracelet:sound';
const MUSIC: FileCode = 'A12';
const VOICE: FileCode = 'A10';
const AMBIENCE: FileCode[] = ['A13', 'A14'];
const AMBIENCE_VOLUME = 0.5;
const MUSIC_VOLUME = 0.24;
const UI_VOLUME = 0.72;
const VOICE_VOLUME = 0.92;
const DUCK_MUSIC_FACTOR = 0.32;
const DUCK_AMBIENCE_FACTOR = 0.45;

const CODE_VOLUME: Partial<Record<FileCode, number>> = {
  A2: 0.52,
  A8: 0.48,
  A10: VOICE_VOLUME,
  A12: MUSIC_VOLUME,
};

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
const failedFiles = new Set<FileCode>();
let ducked = false;
let duckTimer = 0;

/** Smoothly duck background music and ambience while the mother's voice is speaking. */
function setDucked(on: boolean): void {
  if (ducked === on) return;
  ducked = on;
  const music = howls.get(MUSIC);
  if (music?.playing()) {
    const target = on ? MUSIC_VOLUME * DUCK_MUSIC_FACTOR : MUSIC_VOLUME;
    music.fade(music.volume(), target, on ? 240 : 750);
  }
  for (const c of AMBIENCE) {
    const h = howls.get(c);
    const level = Math.max(0, ambienceLevel[c] ?? 0);
    if (h?.playing()) {
      const target = level * AMBIENCE_VOLUME * (on ? DUCK_AMBIENCE_FACTOR : 1);
      h.fade(h.volume(), target, on ? 240 : 750);
    }
  }
}

function duckForVoice(): void {
  window.clearTimeout(duckTimer);
  setDucked(true);
  // Safety release in case onend doesn't fire (e.g. tab backgrounded)
  duckTimer = window.setTimeout(() => setDucked(false), 5800);
}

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
  const baseVol = CODE_VOLUME[code] ?? UI_VOLUME;
  const howl = new Howl({
    src: [asset.webm, asset.mp3],
    format: ['webm', 'mp3'],
    loop: asset.loop === true,
    volume: baseVol,
    preload: true,
    onend: () => {
      if (code === VOICE) {
        window.clearTimeout(duckTimer);
        setDucked(false);
      }
    },
    onloaderror: () => {
      failedFiles.add(code);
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
  if ((!(code in AUDIO) || failedFiles.has(code as FileCode)) && isSynth(code)) {
    getHowl(MUSIC);
    SYNTH[code]();
    return;
  }
  const fileCode = code as FileCode;
  const howl = getHowl(fileCode);
  if (fileCode === VOICE) {
    howl.volume(VOICE_VOLUME);
    duckForVoice();
  }
  howl.play();
}

/** Stop a sound that may still be playing (e.g. the mother's call when its chapter ends). */
export function stopSound(code: FileCode): void {
  const howl = howls.get(code);
  const baseVol = CODE_VOLUME[code] ?? UI_VOLUME;
  if (code === VOICE) {
    window.clearTimeout(duckTimer);
    setDucked(false);
  }
  if (howl?.playing()) howl.fade(howl.volume(), 0, 300).once('fade', () => howl.stop().volume(baseVol));
}

/** Play `code` only if it isn't already playing (for sounds tied to a chapter, not a tap). */
export function ensurePlaying(code: FileCode): void {
  if (!enabled) return;
  const howl = getHowl(code);
  if (!howl.playing()) {
    howl.volume(CODE_VOLUME[code] ?? UI_VOLUME);
    if (code === VOICE) duckForVoice();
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
    howls.get(c)?.volume(v * AMBIENCE_VOLUME * (ducked ? DUCK_AMBIENCE_FACTOR : 1));
  }
}

function startMusic(): void {
  const howl = getHowl(MUSIC);
  if (!howl.playing()) {
    howl.volume(0);
    howl.play();
    howl.fade(0, ducked ? MUSIC_VOLUME * DUCK_MUSIC_FACTOR : MUSIC_VOLUME, 1200);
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
  if (typeof window === 'undefined') return;
  // Pause cleanly when the visitor switches tabs or locks their phone, resume on return
  document.addEventListener('visibilitychange', () => {
    if (!enabled) return;
    Howler.mute(document.hidden);
  });
  if (!enabled) return;
  Howler.mute(true);
  const resume = () => {
    window.removeEventListener('pointerdown', resume);
    window.removeEventListener('keydown', resume);
    if (enabled) setSoundOn(true);
  };
  window.addEventListener('pointerdown', resume, { once: true });
  window.addEventListener('keydown', resume, { once: true });
}
