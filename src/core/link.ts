import type { SignalKind } from './haptics';
import { TOPIC_ROOT, bus, is, listen, onBusState, tabId } from './mqtt';
import { onSignal } from './signal';

/**
 * Phones become bracelets. The computer opens a "room" with a random code and shows it as a QR
 * link; any number of phones open that link, each with its own name. They talk through the page's
 * message line (core/mqtt.ts), on two topics of the room:
 *
 *   …/r/<id>/w   computer → phones: every signal, acks, pongs, the story's stage, who is here
 *   …/r/<id>/p   phones → computer: hello (with a name), a heartbeat, what each one sends
 *
 * The broker is public, so the room is private by construction: <id> is a hash of the code and
 * every message is sealed with AES-GCM under a key derived from the code. The code itself only
 * travels in the QR (the part after # never reaches any server).
 */
export type PhoneAction = { t: 'need'; i: number } | { t: 'buzz' } | { t: 'love' };
export type Guest = { g: string; name: string; tone: number; at: number };
export type Stage = 'story' | 'together' | 'end';
export type ToPhone =
  | { t: 'signal'; kind: SignalKind }
  | { t: 'here'; g: string }
  | { t: 'pong' }
  | { t: 'got'; id: string }
  | { t: 'stage'; stage: Stage }
  | { t: 'guests'; names: string[] };
type FromPhone = (PhoneAction & { id: string; g: string }) | { t: 'hello'; g: string; name: string } | { t: 'ping'; g: string } | { t: 'bye'; g: string };
export type LinkState = 'idle' | 'opening' | 'waiting' | 'connected' | 'error';

const PING_MS = 4000;
const LOST_MS = 12000;
const KINDS: readonly SignalKind[] = ['parent', 'school', 'urgent'];
const STAGES: readonly Stage[] = ['story', 'together', 'end'];
export const GUEST_TONES = 6;

// ── the sealed room ──────────────────────────────────────────────────────────

type Room = { id: string; seal: (m: object) => Promise<{ d: string }>; open: (v: unknown) => Promise<unknown> };

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function makeRoom(code: string): Promise<Room> {
  const enc = new TextEncoder();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('smart-bracelet-room:' + code)));
  const id = Array.from(hash.slice(0, 10), (b) => b.toString(16).padStart(2, '0')).join('');
  const keyBytes = await crypto.subtle.digest('SHA-256', enc.encode('smart-bracelet-key:' + code));
  const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
  return {
    id,
    seal: async (m) => {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(m))));
      const out = new Uint8Array(12 + ct.length);
      out.set(iv);
      out.set(ct, 12);
      return { d: b64(out) };
    },
    open: async (v) => {
      if (!is.obj(v) || typeof v.d !== 'string' || v.d.length > 2000) return null;
      try {
        const raw = unb64(v.d);
        const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12));
        return JSON.parse(new TextDecoder().decode(pt));
      } catch {
        return null; // not sealed with this room's key
      }
    },
  };
}

const topic = (room: Room, side: 'w' | 'p') => `${TOPIC_ROOT}/r/${room.id}/${side}`;

/** The link the phone opens. */
export function wristUrl(code: string): string {
  return `${window.location.origin}${window.location.pathname}#wrist=${code}`;
}

/** The code in this page's address when it was opened from the QR (or null). */
export function wristCodeFromHash(): string | null {
  const m = window.location.hash.match(/^#wrist=([a-z0-9]{4,24})$/);
  return m ? m[1]! : null;
}

/** A visitor's name as typed: trimmed, short, no control characters. */
export function cleanName(s: unknown): string {
  return typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 20) : '';
}

function readFromPhone(v: unknown): FromPhone | null {
  if (!is.obj(v) || !is.id(v.g)) return null;
  const g = v.g;
  if (v.t === 'hello') return { t: 'hello', g, name: cleanName(v.name) };
  if (v.t === 'ping' || v.t === 'bye') return { t: v.t, g };
  if (!is.id(v.id)) return null;
  if (v.t === 'need' && is.int(v.i, 9)) return { t: 'need', i: v.i, id: v.id, g };
  if (v.t === 'buzz' || v.t === 'love') return { t: v.t, id: v.id, g };
  return null;
}

function readToPhone(v: unknown): ToPhone | null {
  if (!is.obj(v)) return null;
  if (v.t === 'pong') return { t: 'pong' };
  if (v.t === 'here' && is.id(v.g)) return { t: 'here', g: v.g };
  if (v.t === 'signal' && KINDS.includes(v.kind as SignalKind)) return { t: 'signal', kind: v.kind as SignalKind };
  if (v.t === 'got' && is.id(v.id)) return { t: 'got', id: v.id };
  if (v.t === 'stage' && STAGES.includes(v.stage as Stage)) return { t: 'stage', stage: v.stage as Stage };
  if (v.t === 'guests' && Array.isArray(v.names)) return { t: 'guests', names: v.names.slice(0, 40).map(cleanName).filter(Boolean) };
  return null;
}

// ── computer side ────────────────────────────────────────────────────────────

export const host = { state: 'idle' as LinkState, code: '', guests: [] as Guest[] };
let room: Room | null = null;
let stage: Stage = 'story';
let watch = 0;
let stopListen: (() => void) | null = null;
let stopState: (() => void) | null = null;
let forwarding: (() => void) | null = null;
const lastSeen = new Map<string, number>();
const stateFns = new Set<(s: LinkState) => void>();
const guestFns = new Set<(g: Guest[], joined?: Guest) => void>();
const actionFns = new Set<(a: PhoneAction, from: Guest | undefined) => void>();

function setHostState(s: LinkState) {
  if (host.state === s) return;
  host.state = s;
  stateFns.forEach((fn) => fn(s));
}

function setGuests(list: Guest[], joined?: Guest) {
  host.guests = list;
  guestFns.forEach((fn) => fn(list, joined));
  setHostState(list.length ? 'connected' : room ? 'waiting' : host.state);
  void sendToPhones({ t: 'guests', names: list.map((g) => g.name).filter(Boolean) });
}

export function onHostState(fn: (s: LinkState) => void): () => void {
  stateFns.add(fn);
  return () => stateFns.delete(fn);
}

/** Who is wearing a phone bracelet now; `joined` is set when someone has just arrived. */
export function onGuests(fn: (g: Guest[], joined?: Guest) => void): () => void {
  guestFns.add(fn);
  return () => guestFns.delete(fn);
}

/** What a phone sends (a need, a shake, «بحبك»), once per message, with who sent it. */
export function onPhoneAction(fn: (a: PhoneAction, from: Guest | undefined) => void): () => void {
  actionFns.add(fn);
  return () => actionFns.delete(fn);
}

export async function sendToPhones(m: ToPhone): Promise<void> {
  if (!room) return;
  bus().publish(topic(room, 'w'), await room.seal(m));
}

/** Tell the phones where the story is (they offer the shared light, then the souvenir). */
export function setStage(s: Stage): void {
  if (s === stage) return;
  stage = s;
  void sendToPhones({ t: 'stage', stage: s });
}

/** Open the room (once; again after an error). */
export async function openHost(): Promise<void> {
  if (host.code && host.state !== 'error') return;
  host.code = tabId() + tabId();
  host.state = 'idle';
  setHostState('opening');
  room = await makeRoom(host.code);
  const r = room;
  const seen = new Set<string>();
  stopListen?.();
  stopListen = listen(topic(r, 'p'), (_t, payload) => {
    void r.open(payload).then((v) => {
      const m = readFromPhone(v);
      if (!m || r !== room) return;
      lastSeen.set(m.g, performance.now());
      let guest = host.guests.find((x) => x.g === m.g);
      if (m.t === 'bye') {
        if (guest) setGuests(host.guests.filter((x) => x.g !== m.g));
        return;
      }
      if (m.t === 'hello') {
        if (!guest) {
          guest = { g: m.g, name: m.name, tone: host.guests.length % GUEST_TONES, at: Date.now() };
          setGuests([...host.guests, guest], guest);
        } else if (guest.name !== m.name) {
          guest = { ...guest, name: m.name };
          setGuests(host.guests.map((x) => (x.g === m.g ? guest! : x)));
        }
        void sendToPhones({ t: 'here', g: m.g });
        void sendToPhones({ t: 'stage', stage });
        return;
      }
      if (!guest) {
        // a phone we haven't met (the computer reloaded): ask it to say hello again
        void sendToPhones({ t: 'pong' });
        return;
      }
      if (m.t === 'ping') {
        void sendToPhones({ t: 'pong' });
        return;
      }
      void sendToPhones({ t: 'got', id: m.id });
      if (seen.has(m.id)) return;
      seen.add(m.id);
      const { id: _id, g: _g, ...action } = m;
      actionFns.forEach((fn) => fn(action as PhoneAction, guest));
    });
  });
  const sync = (up: boolean) => {
    if (!up) setHostState('opening');
    else setHostState(host.guests.length ? 'connected' : 'waiting');
  };
  stopState?.();
  stopState = onBusState(sync);
  sync(bus().connected);
  // a phone that stops pinging has gone (screen off, closed, out of signal)
  window.clearInterval(watch);
  watch = window.setInterval(() => {
    const now = performance.now();
    const alive = host.guests.filter((g) => now - (lastSeen.get(g.g) ?? 0) < LOST_MS);
    if (alive.length !== host.guests.length) setGuests(alive);
  }, 2500);
  // the broker never answered: say so (the panel offers «جرّب تاني»)
  window.setTimeout(() => host.state === 'opening' && setHostState('error'), 12000);
  // every signal of the story is felt on the phones too (but not the ones a phone itself sent)
  forwarding ??= onSignal((e) => {
    if (!e.local && host.guests.length) void sendToPhones({ t: 'signal', kind: e.kind });
  });
}

// ── phone side ───────────────────────────────────────────────────────────────

export type GuestLine = { send: (a: PhoneAction) => string; rename: (name: string) => void; close: () => void };

/**
 * Join the computer's room as `name`. `onMsg` gets the computer's signals, acks, stage and guest
 * list; `onState` says whether the computer is there ('connected') or not ('waiting').
 */
export function joinHost(code: string, name: string, onMsg: (m: ToPhone) => void, onState: (s: LinkState) => void): GuestLine {
  const g = tabId();
  let me = cleanName(name);
  let lastHost = 0;
  let state: LinkState = 'opening';
  let closed = false;
  let r: Room | null = null;
  const set = (s: LinkState) => {
    if (s === state) return;
    state = s;
    onState(s);
  };
  onState('opening');
  const send = async (m: object) => {
    if (r && !closed) bus().publish(topic(r, 'p'), await r.seal({ ...m, g }));
  };
  const hello = () => void send({ t: 'hello', name: me });
  let stop = () => undefined as void;
  void makeRoom(code).then((room) => {
    if (closed) return;
    r = room;
    stop = listen(topic(room, 'w'), (_t, payload) => {
      void room.open(payload).then((v) => {
        const m = readToPhone(v);
        if (!m) return;
        lastHost = performance.now();
        if (m.t === 'here' && m.g !== g) return; // someone else's welcome
        set('connected');
        onMsg(m);
      });
    });
    if (bus().connected) hello();
  });
  const offState = onBusState((up) => (up ? hello() : set('opening')));
  let beats = 0;
  const timer = window.setInterval(() => {
    void send({ t: 'ping' });
    // now and then say hello again, in case the computer reloaded and forgot us
    if (++beats % 5 === 0) hello();
    if (state === 'connected' && performance.now() - lastHost > LOST_MS) set('waiting');
    else if (state === 'opening' && bus().connected) set('waiting');
    if (state !== 'connected') hello();
  }, PING_MS);
  const bye = () => void send({ t: 'bye' });
  window.addEventListener('pagehide', bye);

  return {
    send: (a) => {
      const id = tabId();
      void send({ ...a, id });
      return id;
    },
    rename: (n) => {
      me = cleanName(n);
      hello();
    },
    close: () => {
      bye();
      closed = true;
      stop();
      offState();
      window.clearInterval(timer);
      window.removeEventListener('pagehide', bye);
    },
  };
}
