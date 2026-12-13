import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../components/Icon';
import { site } from '../content/site';
import type { SignalKind } from '../core/haptics';
import { host, onHostState, onPhoneAction, openHost, wristUrl, type LinkState, type PhoneAction } from '../core/link';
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

const KINDS: SignalKind[] = ['parent', 'school', 'urgent'];
const KIND_TONE: Record<SignalKind, string> = { parent: 'var(--mint)', school: 'var(--sun)', urgent: '#FF9E95' };
const isLocal = () => ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

function QrCode({ url }: { url: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let alive = true;
    void import('qrcode').then((QR) => {
      if (!alive || !canvas.current) return;
      void QR.toCanvas(canvas.current, url, { margin: 1, width: 232, color: { dark: '#1D2799', light: '#FFFFFF' }, errorCorrectionLevel: 'M' });
    });
    return () => {
      alive = false;
    };
  }, [url]);
  return <canvas ref={canvas} className={styles.qr} width={232} height={232} aria-label={url} role="img" />;
}

function LinkPanel({ onClose }: { onClose: () => void }) {
  const state = useHostState();
  useEffect(() => {
    openHost();
  }, []);
  // the phone just joined: show it for a moment, then get out of the way of the story
  const was = useRef(state);
  useEffect(() => {
    if (was.current !== 'connected' && state === 'connected') {
      const t = window.setTimeout(onClose, 2600);
      was.current = state;
      return () => window.clearTimeout(t);
    }
    was.current = state;
  }, [state, onClose]);
  const status =
    state === 'connected'
      ? fill(site.story.link.connected, '')
      : state === 'waiting'
        ? site.story.link.waiting.text
        : state === 'error'
          ? site.story.link.error.text
          : site.story.link.preparing.text;
  return (
    <Dialog title={fill(site.story.link.title, '')} onClose={onClose}>
      <div className={styles.link}>
        <div className={styles.qrBox} data-state={state}>
          {host.code && state !== 'error' ? <QrCode url={wristUrl(host.code)} /> : <span className={styles.qrWait} aria-hidden="true" />}
          {state === 'connected' && (
            <span className={styles.qrDone} aria-hidden="true">
              <Icon name="ok" size={64} strokeWidth={3} />
            </span>
          )}
        </div>
        <div className={styles.linkText}>
          <p className={styles.lead}>{site.story.link.scan.text}</p>
          <p className={styles.status} data-state={state} aria-live="polite">
            <span className={styles.dot} />
            {status}
          </p>
          {state === 'error' && (
            <button type="button" className={styles.ghost} onClick={() => openHost()}>
              {site.story.link.retry.text}
            </button>
          )}
          {isLocal() && state !== 'connected' && <p className={styles.note}>{site.story.link.localNote.text}</p>}
          {state === 'connected' && (
            <>
              <p className={styles.sendTitle}>{site.story.link.sendTitle.text}</p>
              <div className={styles.sends}>
                {KINDS.map((k) => (
                  <button key={k} type="button" className={styles.send} style={{ background: KIND_TONE[k] }} onClick={() => signal(k)}>
                    {site.story.wrist.kinds[k].text}
                  </button>
                ))}
              </div>
              <p className={styles.note}>{site.story.link.everyBuzz.text}</p>
            </>
          )}
        </div>
      </div>
    </Dialog>
  );
}

type Arrival = { key: number; action: PhoneAction };

/** What the phone sent, as a big card over the story (and a light, a sound, a shake on this screen). */
function ArrivalCard({ a }: { a: Arrival }) {
  const { action } = a;
  const need = action.t === 'need' ? site.journey.needs[action.i] : undefined;
  const tone = action.t === 'need' ? (action.i === 0 ? 'var(--mint)' : 'var(--sun)') : action.t === 'love' ? '#FF9E95' : 'var(--coral)';
  return (
    <div key={a.key} className={styles.arrival} style={{ '--tone': tone } as CSSProperties} role="status" aria-live="polite">
      <span className={styles.arrivalFrom}>
        <Icon name="phone" size={18} strokeWidth={2.4} />
        {fill(site.story.link.got, '')}
      </span>
      <span className={styles.arrivalBody}>
        {need ? <Icon name={need.icon} size={44} strokeWidth={2.4} /> : <span className={styles.arrivalEmoji}>{action.t === 'love' ? '🤟' : '📳'}</span>}
        <strong>{need ? need.label.text : action.t === 'love' ? site.story.link.love.text : fill(site.story.link.buzz, '')}</strong>
      </span>
    </div>
  );
}

/** Corner button (computers only) + the panel + what the phone sends, shown big. */
export function PhoneLink() {
  const open = useSyncExternalStore(subscribeLink, () => linkOpen);
  const state = useHostState();
  const [arrival, setArrival] = useState<Arrival | null>(null);
  useEffect(() => {
    let timer = 0;
    let n = 0;
    return onPhoneAction((action) => {
      // felt here as a signal: light, sound, the world shakes — but not sent back to the phone
      if (action.t === 'buzz') signal('urgent', { local: true, haptic: false });
      else signal('parent', { local: true, haptic: false, sound: 'A4' });
      setArrival({ key: ++n, action });
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setArrival(null), 4200);
    });
  }, []);
  return (
    <>
      <button type="button" className={styles.linkButton} data-state={state} onClick={() => openLinkPanel(true)}>
        <Icon name="phone" size={20} strokeWidth={2.2} />
        <span>{state === 'connected' ? site.story.link.linked.text : site.story.link.open.text}</span>
        {state === 'connected' && <span className={styles.live} aria-hidden="true" />}
      </button>
      {open && <LinkPanel onClose={() => openLinkPanel(false)} />}
      {arrival && <ArrivalCard a={arrival} />}
    </>
  );
}
