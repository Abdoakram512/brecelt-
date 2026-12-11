import type { AudioCode } from '../content/assets';
import { patternBeats, patternLength, vibrate, type SignalKind } from './haptics';
import { playSound } from './sound';

/**
 * The heart of the site: one call fires the three layers of the same moment —
 * coloured light pulse + sound (if on) + vibration (if supported) — so they can never drift apart.
 *
 *   signal('parent' | 'school' | 'urgent')
 */
export type { SignalKind };

/** Hex values for Three.js materials; CSS uses the matching custom properties. */
export const SIGNAL_COLORS: Record<SignalKind, { hex: string; css: string }> = {
  parent: { hex: '#17A89A', css: 'var(--teal)' },
  school: { hex: '#FFD84D', css: 'var(--yellow)' },
  urgent: { hex: '#F0807A', css: 'var(--coral)' },
};

const SIGNAL_SOUND: Record<SignalKind, AudioCode> = {
  parent: 'A5',
  school: 'A6',
  urgent: 'A7',
};

export type SignalEvent = {
  kind: SignalKind;
  color: { hex: string; css: string };
  /** "On" beats of the vibration pattern as [startMs, durationMs] — the drawn pulse follows them. */
  beats: Array<[number, number]>;
  totalMs: number;
  /** Whether a real vibration was triggered (false on iOS / desktop). */
  vibrated: boolean;
  at: number;
};

type Listener = (e: SignalEvent) => void;
const listeners = new Set<Listener>();

export type SignalOptions = {
  /** Play a different sound for this moment (e.g. A1 on wake, A2 on a tile) or none. */
  sound?: AudioCode | null;
  /** Skip the vibration (e.g. when a vibration just fired). Default true. */
  haptic?: boolean;
};

export function signal(kind: SignalKind, opts: SignalOptions = {}): SignalEvent {
  const sound = opts.sound === undefined ? SIGNAL_SOUND[kind] : opts.sound;
  if (sound) playSound(sound);
  const vibrated = opts.haptic === false ? false : vibrate(kind);
  const event: SignalEvent = {
    kind,
    color: SIGNAL_COLORS[kind],
    beats: patternBeats(kind),
    totalMs: patternLength(kind),
    vibrated,
    at: performance.now(),
  };
  listeners.forEach((fn) => fn(event));
  return event;
}

/** Subscribe to every signal (light pulses, the model's led_ring, …). Returns an unsubscribe. */
export function onSignal(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
