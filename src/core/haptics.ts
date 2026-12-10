/**
 * The three vibration patterns (ms: vibrate, pause, vibrate, …).
 * Real vibration on Android Chrome; a safe no-op everywhere else (iOS gets the drawn pulses only).
 */
export type SignalKind = 'parent' | 'school' | 'urgent';

export const HAPTIC_PATTERNS: Record<SignalKind, readonly number[]> = {
  parent: [120, 80, 120], // two short — message from the parents
  school: [900], // one long — school alert
  urgent: [150, 100, 250, 100, 400], // three, growing — important reminder
};

export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function vibrate(kind: SignalKind): boolean {
  if (!canVibrate()) return false;
  try {
    return navigator.vibrate([...HAPTIC_PATTERNS[kind]]);
  } catch {
    return false;
  }
}

/** Total length of a pattern in ms — used to sync the drawn pulse with the vibration. */
export function patternLength(kind: SignalKind): number {
  return HAPTIC_PATTERNS[kind].reduce((a, b) => a + b, 0);
}

/** The "on" beats of a pattern as [startMs, durationMs] pairs — for drawing the pulse rhythm. */
export function patternBeats(kind: SignalKind): Array<[number, number]> {
  const beats: Array<[number, number]> = [];
  let t = 0;
  HAPTIC_PATTERNS[kind].forEach((ms, i) => {
    if (i % 2 === 0) beats.push([t, ms]);
    t += ms;
  });
  return beats;
}
