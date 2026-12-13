import { TOPIC_ROOT, bus, is, listen, onBusState, tabId } from './mqtt';

/**
 * The shared light at the end. Everyone on the site right now — computers and the phones linked
 * to them — sends lights to the same channel. Every light, from anyone, lights one more child of
 * the crowd island; when all of them are lit, everyone sees the bloom together, then a new round.
 *
 *   …/crowd/h   heartbeat  { s }        (who is here: random per tab, nothing personal)
 *   …/crowd/l   a light    { s, n }     (n: which note it rings, so lights play in key)
 *   …/crowd/b   the bloom  { s, r }
 */
export const KIDS = 24;
const HEARTBEAT_MS = 6000;
const GONE_MS = 16000;
const SEND_EVERY_MS = 160; // at most ~6 lights a second from one tab
const BLOOM_HOLD_MS = 7000;

const T = `${TOPIC_ROOT}/crowd`;

export type CrowdEvent =
  | { type: 'light'; mine: boolean; note: number }
  | { type: 'bloom'; people: number }
  | { type: 'round' }
  | { type: 'people'; people: number }
  | { type: 'line'; up: boolean };

export const crowd = {
  me: tabId(),
  /** People here now, me included. */
  people: 1,
  /** Children lit this round (0 … KIDS). */
  lit: 0,
  round: 1,
  blooming: false,
  /** Whether the shared line is up (otherwise the lights are only mine). */
  up: false,
  started: false,
};

const seen = new Map<string, number>();
const rate = new Map<string, number[]>();
const fns = new Set<(e: CrowdEvent) => void>();
let lastSend = 0;
let lastBloom = 0;

const emit = (e: CrowdEvent) => fns.forEach((fn) => fn(e));

export function onCrowd(fn: (e: CrowdEvent) => void): () => void {
  fns.add(fn);
  return () => fns.delete(fn);
}

function countPeople() {
  const now = performance.now();
  for (const [s, t] of seen) if (now - t > GONE_MS) seen.delete(s);
  const n = 1 + seen.size;
  if (n !== crowd.people) {
    crowd.people = n;
    emit({ type: 'people', people: n });
  }
}

/** A sender may light at most 8 children a second (an open channel: keep one tab from flooding it). */
function allowed(s: string): boolean {
  const now = performance.now();
  const times = (rate.get(s) ?? []).filter((t) => now - t < 1000);
  if (times.length >= 8) return false;
  times.push(now);
  rate.set(s, times);
  return true;
}

function light(mine: boolean, note: number) {
  if (crowd.blooming) return;
  crowd.lit = Math.min(KIDS, crowd.lit + 1);
  emit({ type: 'light', mine, note });
  if (crowd.lit >= KIDS) bloom(true);
}

function bloom(announce: boolean) {
  const now = performance.now();
  if (crowd.blooming || now - lastBloom < 12000) return;
  lastBloom = now;
  crowd.blooming = true;
  crowd.lit = KIDS;
  if (announce && crowd.up) bus().publish(`${T}/b`, { s: crowd.me, r: crowd.round });
  emit({ type: 'bloom', people: crowd.people });
  window.setTimeout(() => {
    crowd.blooming = false;
    crowd.lit = 0;
    crowd.round++;
    emit({ type: 'round' });
  }, BLOOM_HOLD_MS);
}

/** Join the shared channel (once). Safe to call from the story and from the phone page. */
export function startCrowd(): void {
  if (crowd.started) return;
  crowd.started = true;
  listen(`${T}/h`, (_t, p) => {
    if (!is.obj(p) || !is.id(p.s) || p.s === crowd.me) return;
    seen.set(p.s, performance.now());
    countPeople();
  });
  listen(`${T}/l`, (_t, p) => {
    if (!is.obj(p) || !is.id(p.s) || p.s === crowd.me || !is.int(p.n, 99)) return;
    seen.set(p.s, performance.now());
    if (allowed(p.s)) light(false, p.n);
  });
  listen(`${T}/b`, (_t, p) => {
    if (!is.obj(p) || !is.id(p.s) || p.s === crowd.me) return;
    bloom(false);
  });
  const beat = () => crowd.up && bus().publish(`${T}/h`, { s: crowd.me });
  onBusState((up) => {
    crowd.up = up;
    emit({ type: 'line', up });
    beat();
  });
  crowd.up = bus().connected;
  beat();
  window.setInterval(() => {
    beat();
    countPeople();
  }, HEARTBEAT_MS);
}

/** Send one light (from this tab). Returns false when it was too soon after the last one. */
export function sendLight(): boolean {
  const now = performance.now();
  if (now - lastSend < SEND_EVERY_MS || crowd.blooming) return false;
  lastSend = now;
  const note = Math.floor(Math.random() * 6);
  if (crowd.up) bus().publish(`${T}/l`, { s: crowd.me, n: note });
  light(true, note);
  return true;
}
