/**
 * The visitor's own voice as the mother's call. The microphone is analysed on the device only:
 * its signal goes into an AnalyserNode and nowhere else. It is never recorded, never sent and
 * never played back (it has its own AudioContext, apart from the site's sounds).
 *
 *   startMic() → 'on' | 'denied' | 'unsupported'
 *   mic.level  → 0..1, live loudness (read it every frame)
 *   onShout(fn) → a call loud enough and long enough to count
 */
export type MicState = 'idle' | 'asking' | 'on' | 'denied' | 'unsupported';

export const mic = { level: 0, state: 'idle' as MicState };

/** Loudness scale: −55 dBFS (a quiet room) → 0, −10 dBFS (a shout) → 1. */
const FLOOR_DB = -55;
const SPAN_DB = 45;
/**
 * A call: about HOLD_MS of voice louder than SHOUT_LEVEL (normal speaking voice is ~0.5).
 * Loud time adds up and drains slowly, so the dips between syllables («يا… حبيبي») don't reset it,
 * while a clap or a door (one short burst) never gets there.
 */
const SHOUT_LEVEL = 0.52;
const HOLD_MS = 220;
/** After a call, ignore the voice for a moment (the end of the same word is not a second call). */
const REST_MS = 1400;

let stream: MediaStream | null = null;
let ctx: AudioContext | null = null;
let raf = 0;
let mutedUntil = 0;
const stateListeners = new Set<(s: MicState) => void>();
const shoutListeners = new Set<() => void>();

function setState(s: MicState) {
  mic.state = s;
  stateListeners.forEach((fn) => fn(s));
}

export function micSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof AudioContext !== 'undefined';
}

/** Ignore the microphone for `ms` (e.g. while the site itself plays the mother's voice). */
export function muteMic(ms: number): void {
  mutedUntil = Math.max(mutedUntil, performance.now() + ms);
}

export async function startMic(): Promise<MicState> {
  if (mic.state === 'on' || mic.state === 'asking') return mic.state;
  if (!micSupported()) {
    setState('unsupported');
    return mic.state;
  }
  setState('asking');
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
    });
  } catch {
    setState('denied');
    return mic.state;
  }
  ctx = new AudioContext();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser); // analysed only: not connected to the speakers
  const buf = new Float32Array(analyser.fftSize);
  let loudMs = 0;
  let restUntil = 0;
  let last = performance.now();

  const tick = () => {
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i]! * buf[i]!;
    const db = 20 * Math.log10(Math.sqrt(sum / buf.length) + 1e-9);
    const target = Math.min(1, Math.max(0, (db - FLOOR_DB) / SPAN_DB));
    // fast attack, slow release: the meter jumps with the voice and settles gently
    mic.level += (target - mic.level) * (target > mic.level ? 0.5 : 0.08);

    const now = performance.now();
    const dt = Math.min(100, now - last);
    last = now;
    if (now < mutedUntil || now < restUntil) {
      loudMs = 0;
    } else if (target > SHOUT_LEVEL) {
      loudMs += dt;
      if (loudMs > HOLD_MS) {
        loudMs = 0;
        restUntil = now + REST_MS;
        shoutListeners.forEach((fn) => fn());
      }
    } else {
      loudMs = Math.max(0, loudMs - dt * 0.6);
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  setState('on');
  return mic.state;
}

/** Turn the microphone off completely (the browser's recording indicator goes away). */
export function stopMic(): void {
  if (mic.state !== 'on') return;
  cancelAnimationFrame(raf);
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  void ctx?.close();
  ctx = null;
  mic.level = 0;
  setState('idle');
}

export function onMicState(fn: (s: MicState) => void): () => void {
  stateListeners.add(fn);
  return () => stateListeners.delete(fn);
}

export function onShout(fn: () => void): () => void {
  shoutListeners.add(fn);
  return () => shoutListeners.delete(fn);
}
