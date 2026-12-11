import { useRef } from 'react';
import { gsap } from 'gsap';
import { Pulse } from '../components/Pulse';
import { T } from '../components/Text';
import { site } from '../content/site';
import { canVibrate, HAPTIC_PATTERNS, patternBeats, patternLength, type SignalKind } from '../core/haptics';
import { pressDown, pressUp } from '../core/motion';
import { signal, SIGNAL_COLORS } from '../core/signal';
import styles from './Haptics.module.css';

const KINDS: SignalKind[] = ['parent', 'school', 'urgent'];

/**
 * The haptic language: three cards, one per pattern. A tap plays it — a real vibration on
 * Android, and the drawn beats light up in the same rhythm everywhere.
 */
export default function Haptics() {
  return (
    <section id="haptics" className={styles.strip} data-can-vibrate={canVibrate()}>
      {KINDS.map((k) => (
        <PatternCard key={k} kind={k} />
      ))}
    </section>
  );
}

function PatternCard({ kind }: { kind: SignalKind }) {
  const bars = useRef<SVGSVGElement>(null);
  const total = patternLength(kind);
  const beats = patternBeats(kind);

  const play = () => {
    signal(kind);
    const rects = bars.current?.querySelectorAll<SVGRectElement>('[data-beat]');
    if (!rects) return;
    rects.forEach((r, i) => {
      const [start, dur] = beats[i] ?? [0, 0];
      gsap.timeline()
        .set(r, { opacity: 1 }, start / 1000)
        .to(r, { opacity: 0.3, duration: 0.25 }, (start + dur) / 1000);
    });
  };

  // drawing of the pattern: one bar per buzz, its length = its duration, height grows for "urgent"
  const W = 200;
  const pad = 4;
  const scale = (W - pad * 2) / total;
  return (
    <button
      type="button"
      className={`card ${styles.card}`}
      style={{ ['--kind' as string]: SIGNAL_COLORS[kind].css }}
      onPointerDown={(e) => pressDown(e.currentTarget)}
      onPointerUp={(e) => pressUp(e.currentTarget)}
      onPointerLeave={(e) => pressUp(e.currentTarget)}
      onClick={play}
    >
      <Pulse kinds={[kind]} size={84} className={styles.pulse}>
        <span className={styles.dot} />
      </Pulse>
      <T t={site.haptics[kind]} className={styles.name} />
      <svg ref={bars} className={styles.bars} viewBox={`0 0 ${W} 40`} aria-hidden="true">
        {beats.map(([start, dur], i) => {
          const h = kind === 'urgent' ? 14 + i * 9 : 24;
          return <rect key={i} data-beat x={pad + start * scale} y={20 - h / 2} width={Math.max(6, dur * scale)} height={h} rx={h / 2} />;
        })}
      </svg>
      <span className="mono visually-hidden">{HAPTIC_PATTERNS[kind].join(', ')}</span>
    </button>
  );
}
