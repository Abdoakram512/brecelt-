import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../components/Icon';
import { site } from '../content/site';
import type { SignalKind } from '../core/haptics';
import { drawCard } from '../core/card';
import { GUEST_TONES, host, onGuests, onHostState, onPhoneAction, openHost, wristUrl, type Guest, type LinkState, type PhoneAction } from '../core/link';
import { setScrollLocked } from '../core/scroll';
import { signal } from '../core/signal';
import { fill } from './fill';
import styles from './Panels.module.css';

/** A modal panel: Esc or a tap outside closes it; the page behind doesn't scroll. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const id = useId();
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus();
    setScrollLocked(true);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      setScrollLocked(false);
      opener?.focus?.();
    };
  }, [onClose]);
  // portalled to <body> so it sits above the story's own layers (the dock, the stickers)
  return createPortal(
    <div className={styles.backdrop} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby={id} data-lenis-prevent>
        <div className={styles.head}>
          <h2 id={id} className={styles.title}>
            {title}
          </h2>
          <button ref={close} type="button" className={styles.close} aria-label={site.story.link.close.text} onClick={onClose}>
            <Icon name="close" size={22} strokeWidth={2.4} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

// ── the phone link (computer side) ───────────────────────────────────────────

let linkOpen = false;
const linkFns = new Set<() => void>();
export function openLinkPanel(open = true): void {
  linkOpen = open;
  linkFns.forEach((fn) => fn());
}
const subscribeLink = (fn: () => void) => {
  linkFns.add(fn);
  return () => linkFns.delete(fn);
};

function useHostState(): LinkState {
  const [s, setS] = useState(host.state);
  useEffect(() => onHostState(setS), []);
  return s;
}

function useGuests(): Guest[] {
  const [g, setG] = useState(host.guests);
  useEffect(() => onGuests((list) => setG(list)), []);
  return g;
}

const KINDS: SignalKind[] = ['parent', 'school', 'urgent'];
const KIND_TONE: Record<SignalKind, string> = { parent: 'var(--mint)', school: 'var(--sun)', urgent: '#FF9E95' };
/** Each guest's colour, in the order they joined. */
export const GUEST_COLOURS = ['#14C8A0', '#FFD23F', '#FF9E95', '#A9BCFF', '#FFB347', '#6FD3FF'] as const;
const isLocal = () => ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
const ar = (n: number) => n.toLocaleString('ar-EG');
const link = site.story.link;

function QrCode({ url, size = 232 }: { url: string; size?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let alive = true;
    void import('qrcode').then((QR) => {
      if (!alive || !canvas.current) return;
      void QR.toCanvas(canvas.current, url, { margin: 1, width: size, color: { dark: '#1D2799', light: '#FFFFFF' }, errorCorrectionLevel: 'M' });
    });
    return () => {
      alive = false;
    };
  }, [url, size]);
  return <canvas ref={canvas} className={styles.qr} style={{ width: size, height: size }} width={size} height={size} aria-label={url} role="img" />;
}

/** Everyone wearing a phone bracelet, as name chips in their colours. */
function GuestChips({ guests, max = 12 }: { guests: Guest[]; max?: number }) {
  if (!guests.length) return null;
  const shown = guests.slice(-max);
  return (
    <ul className={styles.guests}>
      {shown.map((g) => (
        <li key={g.g} style={{ '--tone': GUEST_COLOURS[g.tone % GUEST_TONES] } as CSSProperties}>
          {g.name || link.someone.text}
        </li>
      ))}
      {guests.length > max && <li className={styles.more}>+{ar(guests.length - max)}</li>}
    </ul>
  );
}

function LinkPanel({ onClose }: { onClose: () => void }) {
  const state = useHostState();
  const guests = useGuests();
  useEffect(() => {
    void openHost();
  }, []);
  const status =
    guests.length > 0
      ? link.guests.text.replace('{n}', ar(guests.length))
      : state === 'waiting'
        ? link.waiting.text
        : state === 'error'
          ? link.error.text
          : link.preparing.text;
  return (
    <Dialog title={link.title.text} onClose={onClose}>
      <div className={styles.link}>
        <div className={styles.qrBox} data-state={state}>
          {host.code && state !== 'error' ? <QrCode url={wristUrl(host.code)} /> : <span className={styles.qrWait} aria-hidden="true" />}
        </div>
        <div className={styles.linkText}>
          <p className={styles.lead}>{link.scan.text}</p>
          <ol className={styles.steps}>
            {link.steps.map((step, i) => (
              <li key={i}>{step.text}</li>
            ))}
          </ol>
          <p className={styles.status} data-state={guests.length ? 'connected' : state} aria-live="polite">
            <span className={styles.dot} />
            {status}
          </p>
          <GuestChips guests={guests} max={18} />
          {state === 'error' && (
            <button type="button" className={styles.ghost} onClick={() => void openHost()}>
              {link.retry.text}
            </button>
          )}
          {isLocal() && <p className={styles.note}>{link.localNote.text}</p>}
          {guests.length > 0 && (
            <>
              <p className={styles.sendTitle}>{link.sendTitle.text}</p>
              <div className={styles.sends}>
                {KINDS.map((k) => (
                  <button key={k} type="button" className={styles.send} style={{ background: KIND_TONE[k] }} onClick={() => signal(k)}>
                    {site.story.wrist.kinds[k].text}
                  </button>
                ))}
              </div>
              <p className={styles.note}>{link.everyBuzz.text}</p>
              <button type="button" className={`${styles.send} ${styles.go}`} onClick={onClose}>
                {link.go.text}
              </button>
            </>
          )}
        </div>
      </div>
    </Dialog>
  );
}

type Arrival = { key: number; action: PhoneAction; from: string };

/** What a phone sent, as a big card over the story (and a light, a sound, a shake on this screen). */
function ArrivalCard({ a }: { a: Arrival }) {
  const { action } = a;
  const need = action.t === 'need' ? site.journey.needs[action.i] : undefined;
  const tone = action.t === 'need' ? (action.i === 0 ? 'var(--mint)' : 'var(--sun)') : action.t === 'love' ? '#FF9E95' : 'var(--coral)';
  return (
    <div key={a.key} className={styles.arrival} style={{ '--tone': tone } as CSSProperties} role="status" aria-live="polite">
      <span className={styles.arrivalFrom}>
        <Icon name="phone" size={18} strokeWidth={2.4} />
        {link.from.text.replace('{name}', a.from || link.someone.text)}
      </span>
      <span className={styles.arrivalBody}>
        {need ? <Icon name={need.icon} size={44} strokeWidth={2.4} /> : <span className={styles.arrivalEmoji}>{action.t === 'love' ? '🤟' : '📳'}</span>}
        <strong>{need ? need.label.text : action.t === 'love' ? link.love.text : fill(link.buzz, '')}</strong>
      </span>
    </div>
  );
}

/** Someone just put on a phone bracelet: their own bracelet card, big, for a moment. */
function JoinCard({ guest, aside }: { guest: Guest; aside: boolean }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let alive = true;
    let made = '';
    const name = guest.name || link.someone.text;
    void drawCard({
      strap: name,
      hello: site.story.light.screenHello.text,
      screen: name,
      title: link.joined.text.replace('{name}', name),
      line: link.joinLine.text,
      brand: site.project.name.text,
      site: window.location.host,
    }).then((blob) => {
      if (!alive || !blob) return;
      made = URL.createObjectURL(blob);
      setUrl(made);
    });
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [guest]);
  return (
    <div className={styles.join} data-aside={aside} role="status" aria-live="polite">
      <div className={styles.joinCard} style={{ '--tone': GUEST_COLOURS[guest.tone % GUEST_TONES] } as CSSProperties}>
        {url ? <img src={url} alt="" width={1080} height={1350} /> : <span className={styles.joinWait} />}
        <strong>{link.joined.text.replace('{name}', guest.name || link.someone.text)}</strong>
      </div>
    </div>
  );
}

/**
 * The corner of the story (computers): the button that opens the room, then a small QR that stays
 * so anyone can still join, the names of those wearing a phone bracelet, and the cards for what
 * they send and for each newcomer.
 */
export function PhoneLink() {
  const open = useSyncExternalStore(subscribeLink, () => linkOpen);
  const state = useHostState();
  const guests = useGuests();
  const [arrival, setArrival] = useState<Arrival | null>(null);
  const [joining, setJoining] = useState<Guest | null>(null);
  useEffect(() => {
    let timer = 0;
    let n = 0;
    return onPhoneAction((action, from) => {
      // felt here as a signal: light, sound, the world shakes — but not sent back to the phones
      if (action.t === 'buzz') signal('urgent', { local: true, haptic: false });
      else signal('parent', { local: true, haptic: false, sound: 'A4' });
      setArrival({ key: ++n, action, from: from?.name ?? '' });
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setArrival(null), 4200);
    });
  }, []);
  useEffect(() => {
    // newcomers one after another, each for a few seconds
    const queue: Guest[] = [];
    let busy = false;
    let timer = 0;
    const next = () => {
      const g = queue.shift();
      if (!g) {
        busy = false;
        setJoining(null);
        return;
      }
      busy = true;
      setJoining(g);
      signal('parent', { local: true, haptic: false, sound: 'A1' });
      timer = window.setTimeout(next, 3600);
    };
    const off = onGuests((_list, joined) => {
      if (!joined) return;
      queue.push(joined);
      if (!busy) next();
    });
    return () => {
      off();
      window.clearTimeout(timer);
    };
  }, []);
  const roomOpen = !!host.code && state !== 'error' && state !== 'idle';
  return (
    <>
      <div className={styles.linkWrap}>
        <button
          type="button"
          className={styles.linkButton}
          data-state={state}
          title={link.hint.text}
          aria-describedby="link-hint-tip"
          onClick={() => openLinkPanel(true)}
        >
          <Icon name="phone" size={20} strokeWidth={2.2} />
          <span>{guests.length ? link.guests.text.replace('{n}', ar(guests.length)) : link.open.text}</span>
          {guests.length > 0 && <span className={styles.live} aria-hidden="true" />}
        </button>
        {!open && guests.length === 0 && (
          <span id="link-hint-tip" className={styles.linkTip}>
            {link.hint.text}
          </span>
        )}
      </div>
      {roomOpen && !open && (
        <button type="button" className={styles.corner} onClick={() => openLinkPanel(true)} aria-label={link.corner.text}>
          <QrCode url={wristUrl(host.code)} size={96} />
          <span>{link.corner.text}</span>
          <GuestChips guests={guests} max={5} />
        </button>
      )}
      {open && <LinkPanel onClose={() => openLinkPanel(false)} />}
      {arrival && <ArrivalCard a={arrival} />}
      {joining && <JoinCard key={joining.g} guest={joining} aside={open} />}
    </>
  );
}
