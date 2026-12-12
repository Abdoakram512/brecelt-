import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Icon } from '../components/Icon';
import { AUDIO, type AudioCode } from '../content/assets';
import { site } from '../content/site';
import { canVibrate, patternBeats, patternLength, vibrate, type SignalKind } from '../core/haptics';
import { joinHost, type Guest, type LinkMsg, type LinkState } from '../core/link';
import { SIGNAL_COLORS } from '../core/signal';
import { CHILD } from '../story/fill';
import styles from './Wrist.module.css';

/**
 * The phone as the bracelet (opened from the QR on the computer: /#wrist=<code>).
 * It shows the child's bracelet face, lights and vibrates with every signal the story sends,
 * and sends the child's two messages back to the computer.
 */
const SOUND: Record<SignalKind, AudioCode> = { parent: 'A5', school: 'A6', urgent: 'A7' };
const NEED_TONE = ['var(--mint)', 'var(--sun)'];

function useClock(): string {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return now.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
}

export default function Wrist({ code }: { code: string }) {
  const [worn, setWorn] = useState(false);
  const [state, setState] = useState<LinkState>('idle');
  const [alert, setAlert] = useState<{ kind: SignalKind; at: number } | null>(null);
  const [sent, setSent] = useState(-1);
  const guest = useRef<Guest | null>(null);
  const face = useRef<HTMLDivElement>(null);
  const sounds = useRef<Partial<Record<AudioCode, HTMLAudioElement>>>({});
  const clock = useClock();

  // the light follows the vibration's rhythm, beat by beat
  useEffect(() => {
    if (!alert) return;
    const el = face.current;
    const beats = patternBeats(alert.kind);
    const total = patternLength(alert.kind);
    let raf = 0;
    let v = 0;
    const tick = () => {
      const t = performance.now() - alert.at;
      const on = beats.some(([s, d]) => t >= s && t < s + d);
      v += ((on ? 1 : 0) - v) * (on ? 0.5 : 0.15);
      el?.style.setProperty('--glow', v.toFixed(3));
      if (t < total + 2600) raf = requestAnimationFrame(tick);
      else {
        el?.style.setProperty('--glow', '0');
        setAlert(null);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [alert]);

  useEffect(() => () => guest.current?.close(), []);

  const wear = async () => {
    setWorn(true);
    // this tap is the gesture browsers need for sound, vibration and keeping the screen on
    for (const code of Object.values(SOUND)) {
      const a = new Audio(AUDIO[code].mp3);
      a.preload = 'auto';
      a.volume = 0.8;
      sounds.current[code] = a;
    }
    vibrate('parent');
    try {
      await (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<unknown> } }).wakeLock?.request('screen');
    } catch {
      /* the screen may dim: the bracelet still works while it is on */
    }
    const onMsg = (m: LinkMsg) => {
      if (m.t !== 'signal') return;
      vibrate(m.kind);
      const a = sounds.current[SOUND[m.kind]];
      if (a) {
        a.currentTime = 0;
        void a.play().catch(() => undefined);
      }
      setAlert({ kind: m.kind, at: performance.now() });
    };
    guest.current = await joinHost(code, onMsg, setState);
  };

  const sendNeed = (i: number) => {
    guest.current?.send({ t: 'need', i });
    navigator.vibrate?.(40);
    setSent(i);
    window.setTimeout(() => setSent((s) => (s === i ? -1 : s)), 2200);
  };

  if (!worn) {
    return (
      <main className={styles.page}>
        <button type="button" className={styles.wear} onClick={() => void wear()}>
          <span className={styles.wearFace}>
            <span className={styles.name}>{CHILD}</span>
          </span>
          <strong>{site.story.wrist.start.text}</strong>
          <span className={styles.wearNote}>{site.story.wrist.startNote.text}</span>
        </button>
      </main>
    );
  }

  const status = state === 'connected' ? site.story.wrist.connected.text : state === 'waiting' || state === 'error' ? site.story.wrist.lost.text : site.story.wrist.connecting.text;
  const tone = alert ? SIGNAL_COLORS[alert.kind].css : 'var(--mint)';
  return (
    <main className={styles.page}>
      <div className={styles.body}>
        <div ref={face} className={styles.face} data-alert={alert ? 'true' : 'false'} style={{ '--tone': tone } as CSSProperties}>
          <p className={styles.status} data-state={state}>
            <span className={styles.dot} />
            {status}
          </p>
          {alert ? (
            <p className={styles.alert} role="alert">
              {site.story.wrist.kinds[alert.kind].text}
            </p>
          ) : (
            <>
              <p className={styles.clock}>{clock}</p>
              <p className={styles.name}>{CHILD}</p>
              <span className={styles.dots} aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </>
          )}
        </div>
      </div>
      <section className={styles.needs} aria-label={site.story.wrist.send.text}>
        <h1 className={styles.needsTitle}>{site.story.wrist.send.text}</h1>
        <div className={styles.tiles}>
          {site.journey.needs.map((n, i) => (
            <button key={i} type="button" className={styles.tile} style={{ background: NEED_TONE[i] }} disabled={state !== 'connected'} onClick={() => sendNeed(i)}>
              <Icon name={sent === i ? 'ok' : n.icon} size={34} strokeWidth={2.4} />
              <span>{sent === i ? site.story.wrist.sent.text : n.label.text}</span>
            </button>
          ))}
        </div>
        {!canVibrate() && <p className={styles.note}>{site.story.wrist.noVibrate.text}</p>}
      </section>
    </main>
  );
}
