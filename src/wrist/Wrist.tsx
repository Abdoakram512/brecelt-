import { Howler } from 'howler';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Icon } from '../components/Icon';
import { site } from '../content/site';
import { crowd, onCrowd, sendLight, startCrowd } from '../core/crowd';
import { canVibrate, patternBeats, patternLength, vibrate, type SignalKind } from '../core/haptics';
import { cleanName, joinHost, type GuestLine, type LinkState, type PhoneAction, type Stage, type ToPhone } from '../core/link';
import { SIGNAL_COLORS } from '../core/signal';
import { SYNTH, crowdNote } from '../core/synth';
import { Souvenir } from './Souvenir';
import styles from './Wrist.module.css';

/**
 * The phone as the bracelet (opened from the QR on the computer: /#wrist=<code>).
 * It shows the child's bracelet face, lights, rings and vibrates with every signal the story sends,
 * and sends back what the child says — each tile shows «وصلت ✓» only once the computer has it.
 * Shaking the phone shakes the computer's screen. «نوّر لطفل» joins the shared light at the end.
 */
const SIGNAL_SOUND: Record<SignalKind, 'A5' | 'A6' | 'A7'> = { parent: 'A5', school: 'A6', urgent: 'A7' };

type Tile = { key: string; action: PhoneAction | 'light'; label: string; icon?: Parameters<typeof Icon>[0]['name']; emoji?: string; tone: string };

const TILES: Tile[] = [
  ...site.journey.needs.map((n, i) => ({ key: `need${i}`, action: { t: 'need', i } as PhoneAction, label: n.label.text, icon: n.icon, tone: i === 0 ? 'var(--mint)' : 'var(--sun)' })),
  { key: 'love', action: { t: 'love' }, label: site.story.wrist.love.text, emoji: '🤟', tone: '#FF9E95' },
  { key: 'light', action: 'light', label: site.story.wrist.light.text, emoji: '✨', tone: '#A9BCFF' },
];

const NAME_KEY = 'smart-bracelet:name';
function storedName(): string {
  try {
    return window.localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}
function saveName(n: string): void {
  try {
    window.localStorage.setItem(NAME_KEY, n);
  } catch {
    /* private mode: the name lives for this visit only */
  }
}

function useClock(): string {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return now.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
}

/** A hard shake (not a tilt): acceleration well past gravity. Asks iOS for permission on the tap. */
async function listenForShake(onShake: () => void): Promise<() => void> {
  const DM = window.DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
  if (!DM) return () => undefined;
  try {
    if (typeof DM.requestPermission === 'function' && (await DM.requestPermission()) !== 'granted') return () => undefined;
  } catch {
    return () => undefined;
  }
  let last = 0;
  const on = (e: DeviceMotionEvent) => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null || a.y == null || a.z == null) return;
    const g = Math.hypot(a.x, a.y, a.z);
    const now = performance.now();
    if (g > 24 && now - last > 1500) {
      last = now;
      onShake();
    }
  };
  window.addEventListener('devicemotion', on);
  return () => window.removeEventListener('devicemotion', on);
}

export default function Wrist({ code }: { code: string }) {
  const [worn, setWorn] = useState(false);
  const [state, setState] = useState<LinkState>('idle');
  const [alert, setAlert] = useState<{ kind: SignalKind; at: number } | null>(null);
  const [tiles, setTiles] = useState<Record<string, 'sent' | 'arrived' | undefined>>({});
  const [people, setPeople] = useState(1);
  const [shook, setShook] = useState(false);
  const [name, setName] = useState(storedName);
  const [stage, setStage] = useState<Stage>('story');
  const [others, setOthers] = useState<string[]>([]);
  const [photo, setPhoto] = useState(false);
  const guest = useRef<GuestLine | null>(null);
  const pending = useRef(new Map<string, string>()); // message id → tile key
  const face = useRef<HTMLDivElement>(null);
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

  const mark = (key: string, v: 'sent' | 'arrived' | undefined, clearAfter = 0) => {
    setTiles((t) => ({ ...t, [key]: v }));
    if (clearAfter) window.setTimeout(() => setTiles((t) => (t[key] === v ? { ...t, [key]: undefined } : t)), clearAfter);
  };

  const send = (tile: Tile) => {
    navigator.vibrate?.(30);
    SYNTH.A2();
    if (tile.action === 'light') {
      if (sendLight()) crowdNote(crowd.round + crowd.lit);
      mark(tile.key, 'arrived', 700);
      return;
    }
    const id = guest.current?.send(tile.action);
    if (!id) return;
    pending.current.set(id, tile.key);
    mark(tile.key, 'sent');
    // no answer in a while: let the tile be pressed again
    window.setTimeout(() => {
      if (pending.current.delete(id)) mark(tile.key, undefined);
    }, 6000);
  };

  const wear = async () => {
    const me = cleanName(name);
    saveName(me);
    setWorn(true);
    // this tap is the gesture browsers need for sound, vibration, motion and keeping the screen on
    Howler.mute(false);
    Howler.volume(1);
    SYNTH.A1();
    vibrate('parent');
    try {
      await (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<unknown> } }).wakeLock?.request('screen');
    } catch {
      /* the screen may dim: the bracelet still works while it is on */
    }
    const onMsg = (m: ToPhone) => {
      if (m.t === 'signal') {
        vibrate(m.kind);
        SYNTH[SIGNAL_SOUND[m.kind]]();
        setAlert({ kind: m.kind, at: performance.now() });
      } else if (m.t === 'stage') {
        setStage(m.stage);
        if (m.stage === 'end') navigator.vibrate?.([80, 60, 80]);
      } else if (m.t === 'guests') {
        setOthers(m.names.filter((n) => n !== me));
      } else if (m.t === 'got') {
        const key = pending.current.get(m.id);
        if (!key) return;
        pending.current.delete(m.id);
        SYNTH.A4();
        mark(key, 'arrived', 2400);
      }
    };
    guest.current = joinHost(code, me, onMsg, setState);
    startCrowd();
    setPeople(crowd.people);
    onCrowd((e) => {
      if (e.type === 'people') setPeople(e.people);
    });
    await listenForShake(() => {
      if (!guest.current) return;
      guest.current.send({ t: 'buzz' });
      navigator.vibrate?.([60, 40, 60]);
      setShook(true);
      window.setTimeout(() => setShook(false), 1200);
    });
  };

  if (!worn) {
    return (
      <main className={styles.page} data-worn="false">
        <form
          className={styles.wear}
          onSubmit={(e) => {
            e.preventDefault();
            void wear();
          }}
        >
          <span className={styles.wearFace}>
            <span className={styles.name}>{cleanName(name) || '✦'}</span>
          </span>
          <label className={styles.nameField}>
            <span>{site.story.wrist.nameAsk.text}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={site.story.wrist.namePh.text} maxLength={20} autoComplete="given-name" enterKeyHint="go" />
          </label>
          <button type="submit" className={styles.wearBtn}>
            {site.story.wrist.start.text}
          </button>
          <span className={styles.wearNote}>{site.story.wrist.startNote.text}</span>
        </form>
      </main>
    );
  }

  const status = state === 'connected' ? site.story.wrist.connected.text : state === 'waiting' || state === 'error' ? site.story.wrist.lost.text : site.story.wrist.connecting.text;
  const tone = alert ? SIGNAL_COLORS[alert.kind].css : 'var(--mint)';
  return (
    <main className={styles.page} data-worn="true" data-shook={shook}>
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
              <p className={styles.braceletOf}>{site.story.wrist.bracelet.text}</p>
              <p className={styles.name}>{cleanName(name) || '✦'}</p>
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
        {stage !== 'story' && <p className={styles.stageHint}>{stage === 'together' ? site.story.wrist.togetherHint.text : site.story.wrist.endHint.text}</p>}
        <button type="button" className={styles.photoBtn} data-loud={stage === 'end'} onClick={() => setPhoto(true)}>
          <span aria-hidden="true">📸</span>
          {site.story.wrist.souvenir.text}
        </button>
        <h1 className={styles.needsTitle}>{site.story.wrist.send.text}</h1>
        <div className={styles.tiles}>
          {TILES.map((t) => {
            const st = tiles[t.key];
            const off = t.action !== 'light' && state !== 'connected';
            return (
              <button key={t.key} type="button" className={styles.tile} data-state={st} data-loud={t.action === 'light' && stage === 'together'} style={{ background: t.tone }} disabled={off || st === 'sent'} onClick={() => send(t)}>
                {st === 'arrived' ? (
                  <Icon name="ok" size={34} strokeWidth={2.6} />
                ) : t.icon ? (
                  <Icon name={t.icon} size={34} strokeWidth={2.4} />
                ) : (
                  <span className={styles.emoji} aria-hidden="true">
                    {t.emoji}
                  </span>
                )}
                <span>{st === 'sent' ? site.story.wrist.sent.text : st === 'arrived' && t.action !== 'light' ? site.story.wrist.arrived.text : t.label}</span>
                {t.action === 'light' && <small>{site.story.wrist.people.text.replace('{n}', people.toLocaleString('ar-EG'))}</small>}
              </button>
            );
          })}
        </div>
        <p className={styles.note}>{state === 'waiting' ? site.story.wrist.waitHost.text : site.story.wrist.shake.text}</p>
        {!canVibrate() && <p className={styles.note}>{site.story.wrist.noVibrate.text}</p>}
      </section>
      {photo && <Souvenir name={cleanName(name)} others={others} onClose={() => setPhoto(false)} />}
    </main>
  );
}
