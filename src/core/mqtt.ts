/**
 * A tiny MQTT 3.1.1 client over WebSocket (QoS 0 only): just enough to pass small JSON messages
 * between browsers through a free public broker, with no account or key. Used for the phone link
 * and the shared light at the end.
 *
 * Public brokers are readable by anyone, so nothing personal is ever sent (no names), and every
 * message received is checked against what we expect before it is used.
 */

const BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const KEEPALIVE = 30; // s

export const TOPIC_ROOT = 'smart-bracelet/v1';

type Handler = (topic: string, payload: unknown) => void;

const enc = new TextEncoder();
const dec = new TextDecoder();

function str(s: string): number[] {
  const b = enc.encode(s);
  return [b.length >> 8, b.length & 255, ...b];
}

function remaining(n: number): number[] {
  const out: number[] = [];
  do {
    let byte = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) byte |= 128;
    out.push(byte);
  } while (n > 0);
  return out;
}

type Bytes = Uint8Array<ArrayBuffer>;

function packet(type: number, body: number[]): Bytes {
  return new Uint8Array([type, ...remaining(body.length), ...body]);
}

export type Bus = {
  publish: (topic: string, payload: unknown, retain?: boolean) => void;
  subscribe: (filter: string) => void;
  close: () => void;
  readonly connected: boolean;
};

/**
 * Connects (trying each broker in turn), keeps the line alive, reconnects when it drops and
 * re-subscribes. `onState` reports true/false as the line comes and goes.
 */
export function connectBus(onMessage: Handler, onState?: (up: boolean) => void): Bus {
  const filters = new Set<string>();
  const queue: Bytes[] = [];
  let ws: WebSocket | null = null;
  let up = false;
  let closed = false;
  let broker = 0;
  let packetId = 1;
  let ping = 0;
  let retry = 0;
  let buf: Bytes = new Uint8Array(0);

  const send = (p: Bytes) => {
    if (ws && up) ws.send(p);
    else if (queue.length < 50) queue.push(p);
  };

  const subPacket = (filter: string) => {
    const id = packetId++ & 0xffff || 1;
    return packet(0x82, [id >> 8, id & 255, ...str(filter), 0]);
  };

  const setUp = (v: boolean) => {
    if (up === v) return;
    up = v;
    onState?.(v);
  };

  const parse = () => {
    // a WebSocket frame can hold part of a packet or several packets
    for (;;) {
      if (buf.length < 2) return;
      let mult = 1;
      let len = 0;
      let i = 1;
      let byte = 0;
      do {
        if (i >= buf.length) return;
        byte = buf[i++]!;
        len += (byte & 127) * mult;
        mult *= 128;
      } while (byte & 128);
      if (buf.length < i + len) return;
      const type = buf[0]! >> 4;
      const body = buf.subarray(i, i + len);
      buf = buf.slice(i + len);
      if (type === 2) {
        // CONNACK
        if (body[1] === 0) {
          setUp(true);
          filters.forEach((f) => ws?.send(subPacket(f)));
          queue.splice(0).forEach((p) => ws?.send(p));
        }
      } else if (type === 3) {
        // PUBLISH (QoS 0: topic, then the payload)
        const tl = (body[0]! << 8) | body[1]!;
        const topic = dec.decode(body.subarray(2, 2 + tl));
        const raw = dec.decode(body.subarray(2 + tl));
        if (raw.length > 2048) continue;
        try {
          onMessage(topic, JSON.parse(raw));
        } catch {
          /* not JSON: not ours */
        }
      }
    }
  };

  const open = () => {
    if (closed) return;
    const id = 'sb-' + Math.random().toString(36).slice(2, 12);
    const sock = new WebSocket(BROKERS[broker % BROKERS.length]!, 'mqtt');
    sock.binaryType = 'arraybuffer';
    ws = sock;
    const giveUp = window.setTimeout(() => sock.readyState !== WebSocket.OPEN && sock.close(), 6000);
    sock.onopen = () => {
      window.clearTimeout(giveUp);
      // CONNECT: "MQTT", level 4, clean session, keep-alive, client id
      sock.send(packet(0x10, [...str('MQTT'), 4, 0x02, KEEPALIVE >> 8, KEEPALIVE & 255, ...str(id)]));
      window.clearInterval(ping);
      ping = window.setInterval(() => sock.readyState === WebSocket.OPEN && sock.send(new Uint8Array([0xc0, 0])), (KEEPALIVE - 5) * 1000);
    };
    sock.onmessage = (e) => {
      const chunk = new Uint8Array(e.data as ArrayBuffer);
      const merged = new Uint8Array(buf.length + chunk.length);
      merged.set(buf);
      merged.set(chunk, buf.length);
      buf = merged;
      parse();
    };
    sock.onclose = () => {
      window.clearTimeout(giveUp);
      window.clearInterval(ping);
      if (ws !== sock) return;
      ws = null;
      buf = new Uint8Array(0);
      const wasUp = up;
      setUp(false);
      if (closed) return;
      // a broker that never answered: try the next one
      if (!wasUp) broker++;
      window.clearTimeout(retry);
      retry = window.setTimeout(open, wasUp ? 800 : 1500);
    };
    sock.onerror = () => sock.close();
  };

  open();

  return {
    publish: (topic, payload, retain = false) => {
      const body = [...str(topic), ...enc.encode(JSON.stringify(payload))];
      send(packet(retain ? 0x31 : 0x30, body));
    },
    subscribe: (filter) => {
      if (filters.has(filter)) return;
      filters.add(filter);
      if (ws && up) ws.send(subPacket(filter));
    },
    close: () => {
      closed = true;
      window.clearTimeout(retry);
      window.clearInterval(ping);
      if (ws && up) ws.send(new Uint8Array([0xe0, 0])); // DISCONNECT
      ws?.close();
      ws = null;
      setUp(false);
    },
    get connected() {
      return up;
    },
  };
}

/** A random id for this tab (not a person: it changes on every visit). */
export function tabId(): string {
  const b = new Uint8Array(6);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => (x % 36).toString(36)).join('');
}

// ── one shared line for the whole page ───────────────────────────────────────

let shared: Bus | null = null;
const routes = new Map<string, Set<Handler>>();
const upFns = new Set<(up: boolean) => void>();

function matches(filter: string, topic: string): boolean {
  return filter.endsWith('/#') ? topic.startsWith(filter.slice(0, -1)) : filter === topic;
}

/** The page's one connection, opened on first use. */
export function bus(): Bus {
  shared ??= connectBus(
    (topic, payload) => routes.forEach((fns, filter) => matches(filter, topic) && fns.forEach((fn) => fn(topic, payload))),
    (up) => upFns.forEach((fn) => fn(up)),
  );
  return shared;
}

/** Listen on a topic (or `prefix/#`); returns a cleanup. */
export function listen(filter: string, fn: Handler): () => void {
  let set = routes.get(filter);
  if (!set) routes.set(filter, (set = new Set()));
  set.add(fn);
  bus().subscribe(filter);
  return () => set!.delete(fn);
}

export function onBusState(fn: (up: boolean) => void): () => void {
  upFns.add(fn);
  return () => upFns.delete(fn);
}

/** Small checks for messages from the open broker. */
export const is = {
  obj: (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v),
  id: (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9]{4,16}$/.test(v),
  int: (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max,
};
