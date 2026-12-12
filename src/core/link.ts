import type { DataConnection, Peer } from 'peerjs';
import type { SignalKind } from './haptics';
import { onSignal } from './signal';

/**
 * The phone becomes the bracelet. The computer opens a "room" with a short random code and shows
 * it as a QR link; the phone opens that link and connects straight to the computer (WebRTC data
 * channel via PeerJS — only the first handshake goes through PeerJS's public server).
 *
 *   computer → phone: every signal (light + vibration on the phone)
 *   phone → computer: the child's messages (a need tile)
 */
export type LinkMsg = { t: 'signal'; kind: SignalKind } | { t: 'need'; i: number } | { t: 'hello' };
export type LinkState = 'idle' | 'opening' | 'waiting' | 'connected' | 'error';

const PREFIX = 'smart-bracelet-v1-';

function randomCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => (b % 36).toString(36)).join('');
}

/** The link the phone opens. */
export function wristUrl(code: string): string {
  return `${window.location.origin}${window.location.pathname}#wrist=${code}`;
}

/** The code in this page's address when it was opened from the QR (or null). */
export function wristCodeFromHash(): string | null {
  const m = window.location.hash.match(/^#wrist=([a-z0-9]{4,16})$/);
  return m ? m[1]! : null;
}

// ── computer side ────────────────────────────────────────────────────────────

export const host = { state: 'idle' as LinkState, code: '' };
let hostPeer: Peer | null = null;
let hostConn: DataConnection | null = null;
let forwarding: (() => void) | null = null;
const stateFns = new Set<(s: LinkState) => void>();
const msgFns = new Set<(m: LinkMsg) => void>();

function setHostState(s: LinkState) {
  host.state = s;
  stateFns.forEach((fn) => fn(s));
}

export function onHostState(fn: (s: LinkState) => void): () => void {
  stateFns.add(fn);
  return () => stateFns.delete(fn);
}

export function onHostMessage(fn: (m: LinkMsg) => void): () => void {
  msgFns.add(fn);
  return () => msgFns.delete(fn);
}

export function sendToPhone(m: LinkMsg): void {
  if (hostConn?.open) hostConn.send(m);
}

/** Open the room (once); resolves when the code is ready to show. */
export async function openHost(): Promise<void> {
  if (hostPeer && host.state !== 'error') return;
  hostPeer?.destroy();
  setHostState('opening');
  const { Peer } = await import('peerjs');
  const code = randomCode();
  const peer = new Peer(PREFIX + code, { debug: 0 });
  hostPeer = peer;
  peer.on('open', () => {
    host.code = code;
    setHostState('waiting');
  });
  peer.on('connection', (conn) => {
    // one phone at a time: a new scan replaces the old one
    if (hostConn && hostConn !== conn) hostConn.close();
    hostConn = conn;
    conn.on('open', () => setHostState('connected'));
    conn.on('data', (d) => msgFns.forEach((fn) => fn(d as LinkMsg)));
    conn.on('close', () => {
      if (hostConn === conn) {
        hostConn = null;
        setHostState('waiting');
      }
    });
  });
  peer.on('disconnected', () => {
    if (!peer.destroyed) peer.reconnect();
  });
  peer.on('error', (e) => {
    // a phone that went away is not an error for the room itself
    if (e.type === 'peer-unavailable') return;
    setHostState('error');
  });
  // every signal of the story is felt on the phone too
  forwarding ??= onSignal((e) => sendToPhone({ t: 'signal', kind: e.kind }));
}

// ── phone side ───────────────────────────────────────────────────────────────

export type Guest = { send: (m: LinkMsg) => void; close: () => void };

/** Connect to the computer's room; reconnects by itself if the line drops. */
export async function joinHost(code: string, onMsg: (m: LinkMsg) => void, onState: (s: LinkState) => void): Promise<Guest> {
  const { Peer } = await import('peerjs');
  let closed = false;
  let conn: DataConnection | null = null;
  let retry = 0;
  const peer = new Peer({ debug: 0 });
  onState('opening');

  const dial = () => {
    if (closed || peer.destroyed) return;
    const c = peer.connect(PREFIX + code, { reliable: true });
    conn = c;
    c.on('open', () => {
      onState('connected');
      c.send({ t: 'hello' } satisfies LinkMsg);
    });
    c.on('data', (d) => onMsg(d as LinkMsg));
    c.on('close', () => {
      if (closed) return;
      onState('waiting');
      window.clearTimeout(retry);
      retry = window.setTimeout(dial, 2000);
    });
  };
  peer.on('open', dial);
  peer.on('disconnected', () => {
    if (!peer.destroyed) peer.reconnect();
  });
  peer.on('error', (e) => {
    if (closed) return;
    onState(e.type === 'peer-unavailable' ? 'waiting' : 'error');
    window.clearTimeout(retry);
    retry = window.setTimeout(dial, 3000);
  });

  return {
    send: (m) => {
      if (conn?.open) conn.send(m);
    },
    close: () => {
      closed = true;
      window.clearTimeout(retry);
      peer.destroy();
    },
  };
}
