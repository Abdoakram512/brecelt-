import { Howler } from 'howler';
import { HAPTIC_PATTERNS, type SignalKind } from './haptics';

/**
 * The bracelet's own voice, played live with WebAudio instead of from files: soft wooden
 * kalimba plucks, all in one key (D major pentatonic), so every sound on the site belongs
 * to the same family. The vibration patterns are played as the same rhythm the wrist
 * feels — a low hum under each beat, a note on top — so ear, eye and skin get one signal.
 *
 * Everything goes through Howler's master gain, so the site's mute and its hearing-loss
 * filter (setMuffle) apply to these sounds as well.
 */

// D major pentatonic, D4 … D6
const N = {
  D4: 293.66,
  E4: 329.63,
  Fs4: 369.99,
  A4: 440,
  B4: 493.88,
  D5: 587.33,
  E5: 659.25,
  Fs5: 739.99,
  A5: 880,
  B5: 987.77,
  D6: 1174.66,
} as const;

let bus: GainNode | null = null;
let wet: GainNode | null = null;

/** Out bus (dry + a small room) wired into Howler's master, created on first use. */
function out(): { ctx: AudioContext; dry: GainNode; room: GainNode } | null {
  const ctx = Howler.ctx as AudioContext | undefined;
  const master = (Howler as unknown as { masterGain?: GainNode }).masterGain;
  if (!ctx || !master) return null;
  if (!bus || !wet) {
    bus = ctx.createGain();
    bus.gain.value = 0.55;
    bus.connect(master);
    // a small, soft room: decaying stereo noise as the impulse
    const len = Math.floor(ctx.sampleRate * 1.4);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    const verb = ctx.createConvolver();
    verb.buffer = ir;
    wet = ctx.createGain();
    wet.gain.value = 0.32;
    wet.connect(verb);
    verb.connect(bus);
  }
  return { ctx, dry: bus, room: wet };
}

/** One kalimba pluck: a sine body, a bright fast-dying tine partial, a soft octave. */
function pluck(freq: number, at: number, gain = 0.5, decay = 0.9): void {
  const o = out();
  if (!o) return;
  const { ctx, dry, room } = o;
  const t = ctx.currentTime + at;
  const v = ctx.createGain();
  v.connect(dry);
  v.connect(room);
  const partials: Array<[number, OscillatorType, number, number]> = [
    [1, 'sine', 1, decay],
    [2, 'triangle', 0.12, decay * 0.35],
    [5.4, 'sine', 0.2, 0.07], // the metal tine's ping
  ];
  for (const [mult, type, amp, dec] of partials) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq * mult;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain * amp, t + 0.004);
    g.gain.setTargetAtTime(0, t + 0.004, dec / 4);
    osc.connect(g).connect(v);
    osc.start(t);
    osc.stop(t + dec * 1.6 + 0.1);
  }
}

/** The vibration made audible: a low, soft hum that trembles for exactly `ms`. */
function hum(at: number, ms: number, gain = 0.22): void {
  const o = out();
  if (!o) return;
  const { ctx, dry } = o;
  const t = ctx.currentTime + at;
  const dur = ms / 1000;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = 146.83; // D3, under the plucks
  const trem = ctx.createOscillator();
  trem.frequency.value = 34; // the motor's flutter
  const tremDepth = ctx.createGain();
  tremDepth.gain.value = gain * 0.45;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.02);
  g.gain.setValueAtTime(gain, t + Math.max(0.02, dur - 0.04));
  g.gain.linearRampToValueAtTime(0, t + dur);
  trem.connect(tremDepth).connect(g.gain);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 600;
  osc.connect(lp).connect(g).connect(dry);
  osc.start(t);
  trem.start(t);
  osc.stop(t + dur + 0.05);
  trem.stop(t + dur + 0.05);
}

/** Air moving: band-passed noise that sweeps up (or down) over `dur` seconds. */
function air(at: number, dur: number, from: number, to: number, gain = 0.16): void {
  const o = out();
  if (!o) return;
  const { ctx, dry, room } = o;
  const t = ctx.currentTime + at;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(from, t);
  bp.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + dur * 0.45);
  g.gain.linearRampToValueAtTime(0, t + dur);
  src.connect(bp).connect(g);
  g.connect(dry);
  g.connect(room);
  src.start(t);
}

const arp = (notes: number[], step: number, gain = 0.45, decay = 0.9) => notes.forEach((f, i) => pluck(f, i * step, gain, decay));

/** Each signal: its vibration rhythm as a hum, a note on every beat, rising for the urgent one. */
const SIGNAL_NOTES: Record<SignalKind, number[]> = {
  parent: [N.Fs5, N.A5], // two short, warm
  school: [N.E5], // one long
  urgent: [N.D5, N.Fs5, N.A5], // three, growing
};

function playSignal(kind: SignalKind): void {
  let t = 0;
  let beat = 0;
  HAPTIC_PATTERNS[kind].forEach((ms, i) => {
    if (i % 2 === 0) {
      const strength = kind === 'urgent' ? 0.32 + beat * 0.08 : 0.4;
      pluck(SIGNAL_NOTES[kind][beat] ?? N.A5, t / 1000, strength, kind === 'school' ? 1.4 : 0.8);
      hum(t / 1000, ms, kind === 'urgent' ? 0.16 + beat * 0.05 : 0.18);
      beat++;
    }
    t += ms;
  });
}

export type SynthCode = 'A1' | 'A2' | 'A3' | 'A4' | 'A5' | 'A6' | 'A7' | 'A8' | 'A9' | 'A11' | 'A15' | 'A16';

/** The words of the story arrive on a gentle walk up the scale, one note per new line. */
const LINE_NOTES = [N.D5, N.E5, N.Fs5, N.A5, N.B5, N.A5, N.Fs5, N.E5];
let line = 0;

export const SYNTH: Record<SynthCode, () => void> = {
  /** the bracelet wakes: four notes climbing */
  A1: () => arp([N.D5, N.Fs5, N.A5, N.D6], 0.085, 0.42, 1.2),
  /** a tile is tapped */
  A2: () => pluck(N.A5, 0, 0.3, 0.35),
  /** a message leaves: a quick climb carried on air */
  A3: () => {
    arp([N.D5, N.E5, N.Fs5, N.A5, N.B5], 0.05, 0.3, 0.6);
    air(0, 0.55, 500, 2600, 0.1);
  },
  /** a notification lands: two notes, up */
  A4: () => {
    pluck(N.Fs5, 0, 0.45, 0.9);
    pluck(N.B5, 0.15, 0.45, 1.1);
  },
  A5: () => playSignal('parent'),
  A6: () => playSignal('school'),
  A7: () => playSignal('urgent'),
  /** between worlds: a soft rush of air under the rings */
  A8: () => air(0, 0.75, 300, 1800, 0.14),
  /** the bracelet comes apart: notes tumbling down */
  A9: () => {
    arp([N.D6, N.B5, N.A5, N.Fs5, N.E5, N.D5], 0.055, 0.3, 0.7);
    air(0, 0.5, 2200, 500, 0.07);
  },
  /** the signature: three dots */
  A11: () => arp([N.D5, N.Fs5, N.A5], 0.13, 0.38, 0.8),
  /** a new line of the story appears: one soft note */
  A15: () => pluck(LINE_NOTES[line++ % LINE_NOTES.length]!, 0, 0.16, 0.9),
  /** a part clicks into place */
  A16: () => {
    pluck(N.A4 * 2, 0, 0.22, 0.18);
    air(0, 0.12, 2400, 1400, 0.05);
  },
};

export function isSynth(code: string): code is SynthCode {
  return code in SYNTH;
}

/** Notes of the shared «light» each visitor sends at the end (they ring together, in key). */
export const CROWD_NOTES = [N.D5, N.E5, N.Fs5, N.A5, N.B5, N.D6, N.A4, N.B4, N.Fs4, N.E4, N.D4];

/** One light arriving from someone (a soft high pluck, its pitch by who sent it). */
export function crowdNote(i: number, gain = 0.26): void {
  pluck(CROWD_NOTES[Math.abs(i) % CROWD_NOTES.length]!, 0, gain, 1.1);
}

/** Everyone together: a chord blooming upward. */
export function crowdBloom(): void {
  arp([N.D4, N.A4, N.D5, N.Fs5, N.A5, N.D6], 0.07, 0.36, 1.8);
  air(0, 1.2, 400, 3000, 0.08);
}
