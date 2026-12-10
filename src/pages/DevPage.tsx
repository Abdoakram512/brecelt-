import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AssetImage, AssetStill, AssetVideo } from '../components/Placeholder';
import { Pulse } from '../components/Pulse';
import { SignatureDots } from '../components/SignatureDots';
import { T } from '../components/Text';
import { AUDIO, IMAGES, STILLS, VIDEOS, type AudioCode, type ImageCode, type StillCode, type VideoCode } from '../content/assets';
import { collectPlaceholders } from '../content/placeholders';
import { site } from '../content/site';
import { canVibrate, HAPTIC_PATTERNS } from '../core/haptics';
import { pressDown, pressUp } from '../core/motion';
import { onSignal, signal, SIGNAL_COLORS, type SignalEvent, type SignalKind } from '../core/signal';
import { isSoundOn, onSoundChange, playSound } from '../core/sound';
import styles from './DevPage.module.css';

const KINDS: SignalKind[] = ['parent', 'school', 'urgent'];
const SWATCHES = ['cream', 'surface', 'navy', 'teal', 'yellow', 'coral', 'gold'] as const;

/** Dev-only test bench: fire each signal, check tokens, see every asset placeholder. */
export default function DevPage() {
  const [log, setLog] = useState<SignalEvent[]>([]);
  const soundOn = useSyncExternalStore(onSoundChange, isSoundOn, () => false);
  const placeholders = collectPlaceholders();

  useEffect(() => onSignal((e) => setLog((l) => [e, ...l].slice(0, 6))), []);

  return (
    <main className={styles.page} dir="rtl">
      <header className={styles.header}>
        <h1 className="heading" dir="ltr">/dev</h1>
        <SignatureDots size={10} />
        <p className="mono">
          sound: {soundOn ? 'on' : 'off'} · vibration API: {canVibrate() ? 'available' : 'not available (iOS / desktop)'}
        </p>
      </header>

      <section className={`card ${styles.block}`}>
        <h2>signal(kind)</h2>
        <p className={styles.hint} dir="ltr">
          One call → light pulse + sound (if on, top corner) + vibration (Android). Turn sound on to hear A5/A6/A7 (silent placeholders for now).
        </p>
        <Pulse size={180} className={styles.stage}>
          <div className={styles.device} aria-hidden="true" />
        </Pulse>
        <div className={styles.row}>
          {KINDS.map((k) => (
            <SignalButton key={k} kind={k} />
          ))}
        </div>
        <ol className={`mono ${styles.log}`} dir="ltr">
          {log.map((e) => (
            <li key={e.at}>
              {Math.round(e.at)}ms · {e.kind} · beats {JSON.stringify(e.beats)} · vibrated: {String(e.vibrated)}
            </li>
          ))}
        </ol>
      </section>

      <section className={`card ${styles.block}`}>
        <h2>Tokens</h2>
        <div className={styles.swatches}>
          {SWATCHES.map((s) => (
            <div key={s} className={styles.swatch}>
              <span style={{ background: `var(--${s})` }} />
              <code className="mono">--{s}</code>
            </div>
          ))}
        </div>
        <p className={styles.fontHeading}>
          <T t={site.project.name} /> — Alexandria 700
        </p>
        <p>
          <T t={site.wake.line} /> — IBM Plex Sans Arabic 400
        </p>
      </section>

      <section className={`card ${styles.block}`}>
        <h2>Assets ({Object.keys(IMAGES).length + Object.keys(VIDEOS).length + Object.keys(STILLS).length} visual · {Object.keys(AUDIO).length} audio)</h2>
        <div className={styles.grid}>
          {(Object.keys(IMAGES) as ImageCode[]).map((c) => (
            <figure key={c} className={styles.fig}>
              <AssetImage code={c} />
              <figcaption className="mono">{c} · {IMAGES[c].note}</figcaption>
            </figure>
          ))}
          {(Object.keys(VIDEOS) as VideoCode[]).map((c) => (
            <figure key={c} className={styles.fig}>
              <AssetVideo code={c} />
              <figcaption className="mono">{c} · {VIDEOS[c].note}</figcaption>
            </figure>
          ))}
          {(Object.keys(STILLS) as StillCode[]).map((c) => (
            <figure key={c} className={styles.fig}>
              <AssetStill code={c} />
              <figcaption className="mono">{c} · {STILLS[c].note}</figcaption>
            </figure>
          ))}
        </div>
        <div className={styles.row}>
          {(Object.keys(AUDIO) as AudioCode[]).map((c) => (
            <button key={c} type="button" className="btn" title={AUDIO[c].note} onClick={() => playSound(c)}>
              ▶ {c}
            </button>
          ))}
        </div>
      </section>

      <section className={`card ${styles.block}`}>
        <h2>Placeholders still in content ({placeholders.length})</h2>
        <ul className={`mono ${styles.list}`} dir="ltr">
          {placeholders.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function SignalButton({ kind }: { kind: SignalKind }) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={ref}
      type="button"
      className={`btn ${styles.signalBtn}`}
      style={{ ['--kind' as string]: SIGNAL_COLORS[kind].css }}
      onPointerDown={() => ref.current && pressDown(ref.current)}
      onPointerUp={() => ref.current && pressUp(ref.current)}
      onPointerLeave={() => ref.current && pressUp(ref.current)}
      onClick={() => signal(kind)}
    >
      <T t={site.haptics[kind]} />
      <span className="mono">
        {kind} [{HAPTIC_PATTERNS[kind].join(', ')}]
      </span>
    </button>
  );
}
