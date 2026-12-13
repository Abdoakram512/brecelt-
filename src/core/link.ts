import type { SignalKind } from './haptics';
import { TOPIC_ROOT, bus, is, listen, onBusState, tabId } from './mqtt';
import { onSignal } from './signal';

/**
 * The phone becomes the bracelet. The computer opens a "room" with a short random code and shows
 * it as a QR link; the phone opens that link. Both talk through the page's message line
 * (core/mqtt.ts), on two topics of the room:
 *
 *   …/r/<code>/w   computer → phone: every signal (light + vibration on the phone), acks, pongs
 *   …/r/<code>/p   phone → computer: hello, a heartbeat, and what the child sends
 *
 * The phone says hello and pings every few seconds; the computer answers each ping, so both
 * sides always know whether the other is still there.
 */
export type PhoneAction = { t: 'need'; i: number } | { t: 'buzz' } | { t: 'love' };
export type ToPhone = { t: 'signal'; kind: SignalKind } | { t: 'here' } | { t: 'pong' } | { t: 'got'; id: string };
export type FromPhone = (PhoneAction & { id: string }) | { t: 'hello' } | { t: 'ping' };
export type LinkState = 'idle' | 'opening' | 'waiting' | 'connected' | 'error';

const PING_MS = 4000;
const LOST_MS = 11000;
const KINDS: readonly SignalKind[] = ['parent', 'school', 'urgent'];

const room = (code: string, side: 'w' | 'p') => `${TOPIC_ROOT}/r/${code}/${side}`;

/** The link the phone opens. */
export function wristUrl(code: string): string {
  return `${window.location.origin}${window.location.pathname}#wrist=${code}`;
}

/** The code in this page's address when it was opened from the QR (or null). */
export function wristCodeFromHash(): string | null {
  const m = window.location.hash.match(/^#wrist=([a-z0-9]{4,16})$/);
  return m ? m[1]! : null;
}

function readFromPhone(v: unknown): FromPhone | null {
  if (!is.obj(v)) return null;
  if (v.t === 'hello' || v.t === 'ping') return { t: v.t };
  if (!is.id(v.id)) return null;
  if (v.t === 'need' && is.int(v.i, 9)) return { t: 'need', i: v.i, id: v.id };
  if (v.t === 'buzz' || v.t === 'love') return { t: v.t, id: v.id };
  return null;
}

function readToPhone(v: unknown): ToPhone | null {
  if (!is.obj(v)) return null;
  if (v.t === 'here' || v.t === 'pong') return { t: v.t };
  if (v.t === 'signal' && KINDS.includes(v.kind as SignalKind)) return { t: 'signal', kind: v.kind as SignalKind };
  if (v.t === 'got' && is.id(v.id)) return { t: 'got', id: v.id };
  return null;
}

// ── computer side ────────────────────────────────────────────────────────────

export const host = { state: 'idle' as LinkState, code: '' };
let lastPhone = 0;
let watch = 0;
let stopListen: (() => void) | null = null;
let stopState: (() => void) | null = null;
let forwarding: (() => void) | null = null;
const stateFns = new Set<(s: LinkState) => void>();
const actionFns = new Set<(a: PhoneAction) => void>();

function setHostState(s: LinkState) {
  if (host.state === s) return;
  host.state = s;
  stateFns.forEach((fn) => fn(s));
}

export function onHostState(fn: (s: LinkState) => void): () => void {
  stateFns.add(fn);
  return () => stateFns.delete(fn);
}

/** What the phone sends (a need, a shake, «بحبك»), once per message. */
export function onPhoneAction(fn: (a: PhoneAction) => void): () => void {
  actionFns.add(fn);
  return () => actionFns.delete(fn);
}

export function sendToPhone(m: ToPhone): void {
  if (host.code) bus().publish(room(host.code, 'w'), m);
}

/** Open the room (once; again after an error). */
export function openHost(): void {
  if (host.code && host.state !== 'error') return;
  host.code = tabId() + tabId().slice(0, 2);
  host.state = 'idle';
  setHostState('opening');
  const seen = new Set<string>();
  stopListen?.();
  stopListen = listen(room(host.code, 'p'), (_t, payload) => {
    const m = readFromPhone(payload);
    if (!m) return;
    lastPhone = performance.now();
    setHostState('connected');
    if (m.t === 'hello') sendToPhone({ t: 'here' });
    else if (m.t === 'ping') sendToPhone({ t: 'pong' });
    else {
      sendToPhone({ t: 'got', id: m.id });
      if (seen.has(m.id)) return;
      seen.add(m.id);
      const { id: _id, ...action } = m;
      actionFns.forEach((fn) => fn(action as PhoneAction));
    }
  });
  const sync = (up: boolean) => {
    if (!up) setHostState(host.state === 'connected' ? 'waiting' : 'opening');
    else if (host.state !== 'connected') setHostState('waiting');
  };
  stopState?.();
  stopState = onBusState(sync);
  sync(bus().connected);
  // a phone that stops pinging has gone (screen off, closed, out of signal)
  window.clearInterval(watch);
  watch = window.setInterval(() => {
    if (host.state === 'connected' && performance.now() - lastPhone > LOST_MS) setHostState('waiting');
  }, 2000);
  // the broker never answered: say so (the panel offers «جرّب تاني»)
  window.setTimeout(() => host.state === 'opening' && setHostState('error'), 12000);
  // every signal of the story is felt on the phone too (but not the ones the phone itself sent)
  forwarding ??= onSignal((e) => {
    if (!e.local && host.state === 'connected') sendToPhone({ t: 'signal', kind: e.kind });
  });
}

// ── phone side ───────────────────────────────────────────────────────────────

export type Guest = { send: (a: PhoneAction) => string; close: () => void };

/**
 * Join the computer's room. `onMsg` gets the computer's signals and acks; `onState` says
 * whether the computer is there ('connected') or not ('waiting').
 */
export function joinHost(code: string, onMsg: (m: ToPhone) => void, onState: (s: LinkState) => void): Guest {
  let lastHost = 0;
  let state: LinkState = 'opening';
  const set = (s: LinkState) => {
    if (s === state) return;
    state = s;
    onState(s);
  };
  onState('opening');
  const stop = listen(room(code, 'w'), (_t, payload) => {
    const m = readToPhone(payload);
    if (!m) return;
    lastHost = performance.now();
    set('connected');
    onMsg(m);
  });
  const hello = () => bus().publish(room(code, 'p'), { t: 'hello' });
  const offState = onBusState((up) => (up ? hello() : set('opening')));
  if (bus().connected) hello();
  const timer = window.setInterval(() => {
    bus().publish(room(code, 'p'), { t: 'ping' });
    if (state === 'connected' && performance.now() - lastHost > LOST_MS) set('waiting');
    else if (state === 'opening' && bus().connected) set('waiting');
  }, PING_MS);

  return {
    send: (a) => {
      const id = tabId();
      bus().publish(room(code, 'p'), { ...a, id });
      return id;
    },
    close: () => {
      stop();
      offState();
      window.clearInterval(timer);
    },
  };
}
