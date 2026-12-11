import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { AssetImage, AssetVideo } from '../components/Placeholder';
import { Pulse } from '../components/Pulse';
import { T } from '../components/Text';
import { SCENE_ANCHORS } from '../content/assets';
import { site } from '../content/site';
import { useIsPhone, useReducedMotion } from '../core/media';
import { DUR } from '../core/motion';
import { signal } from '../core/signal';
import { playSound } from '../core/sound';
import styles from './Problem.module.css';

type Mode = 'without' | 'with';

const RINGS = 4;
const RING_GAP = 0.32; // s between two rings of the same call
const ARC = 0.62; // half-angle of each wave arc (rad)

/**
 * The problem in one scene: the mother calls, the boy has his back to her.
 * «بدون الإسورة»: the sound waves fade out before they reach him.
 * «بالإسورة»: the same waves arrive, the bracelet on his wrist pulses and buzzes, he turns (P2).
 * Readable with the sound off — the waves and the pulse carry the meaning.
 */
export default function Problem() {
  const phone = useIsPhone();
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<Mode>('without');
  const [videoOn, setVideoOn] = useState(false);
  const [turned, setTurned] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const started = useRef(false);

  // scene geometry in a viewBox matching the image ratio, so the arcs stay round
  const vb = phone ? { w: 100, h: 125 } : { w: 100, h: 56.25 };
  const a = phone ? SCENE_ANCHORS.mobile : SCENE_ANCHORS.desktop;
  const m = { x: a.mother[0] * vb.w, y: a.mother[1] * vb.h };
  const b = { x: a.boyWrist[0] * vb.w, y: a.boyWrist[1] * vb.h };
  const dist = Math.hypot(b.x - m.x, b.y - m.y);
  const ang = Math.atan2(b.y - m.y, b.x - m.x);

  const arcPath = useMemo(() => {
    // unit arc (radius 1) facing the boy; scaled per ring with a transform
    const x0 = Math.cos(ang - ARC);
    const y0 = Math.sin(ang - ARC);
    const x1 = Math.cos(ang + ARC);
    const y1 = Math.sin(ang + ARC);
    return `M ${x0} ${y0} A 1 1 0 0 1 ${x1} ${y1}`;
  }, [ang]);

  const play = useCallback(
    (next: Mode, withSound: boolean) => {
      const root = svg.current;
      if (!root) return;
      tl.current?.kill();
      const rings = root.querySelectorAll<SVGPathElement>('[data-ring]');
      gsap.set(rings, { opacity: 0, attr: { transform: `translate(${m.x} ${m.y}) scale(0.01)` } });
      if (withSound) playSound('A10');

      const reach = next === 'with' ? dist : dist * 0.55; // without: the call dies out halfway
      const t = gsap.timeline({ repeat: next === 'without' && !reduced ? -1 : 0, repeatDelay: DUR.zoom });
      rings.forEach((ring, i) => {
        const at = i * RING_GAP;
        t.fromTo(
          ring,
          { opacity: 0.95, attr: { transform: `translate(${m.x} ${m.y}) scale(${dist * 0.06})` } },
          {
            attr: { transform: `translate(${m.x} ${m.y}) scale(${reach})` },
            opacity: next === 'with' ? 0.75 : 0,
            duration: DUR.zoom,
            ease: next === 'with' ? 'none' : 'power1.out',
          },
          at,
        );
        if (next === 'with') t.to(ring, { opacity: 0, duration: DUR.press }, at + DUR.zoom);
      });
      if (next === 'with') {
        // the waves arrive → the bracelet answers: light + vibration, and he turns
        t.call(() => {
          signal('parent');
          setTurned(true);
        }, [], (RINGS - 1) * RING_GAP + DUR.zoom * 0.6);
      }
      tl.current = t;
    },
    [dist, m.x, m.y, reduced],
  );

  const choose = (next: Mode) => {
    setMode(next);
    setTurned(false);
    play(next, true);
  };

  // first view: show the call fading out, silently (no sound before the visitor acts)
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const call = gsap.delayedCall(DUR.zoom, () => play('without', false));
    return () => {
      call.kill();
    };
  }, [play]);

  // re-run when the layout flips between phone and desktop
  useEffect(() => {
    if (!started.current) return;
    play(mode, false);
    return () => {
      tl.current?.kill();
    };
  }, [phone]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => void tl.current?.kill(), []);

  const stat = site.problem.statistic;

  return (
    <div className={styles.wrap}>
      <div className={styles.scene} data-phone={phone} data-turned={turned}>
        <AssetImage code="P1" className={`${styles.layer} ${styles.p1}`} eager />
        {/* the 16:9 loop only on wide screens; phones keep the 4:5 still (and the data) */}
        {!reduced && !phone && (
          <AssetVideo code="V1" className={`${styles.layer} ${styles.video}`} style={{ opacity: videoOn ? 1 : 0 }} onPlaying={() => setVideoOn(true)} />
        )}
        <AssetImage code="P2" className={`${styles.layer} ${styles.p2}`} />

        <svg ref={svg} className={styles.waves} viewBox={`0 0 ${vb.w} ${vb.h}`} aria-hidden="true">
          {Array.from({ length: RINGS }, (_, i) => (
            <path
              key={i}
              data-ring
              d={arcPath}
              className={mode === 'with' ? styles.ringWith : styles.ring}
              vectorEffect="non-scaling-stroke"
              opacity={0}
            />
          ))}
        </svg>

        <Pulse
          kinds={['parent']}
          size="clamp(56px, 12vw, 120px)"
          className={styles.wrist}
          style={{ left: `${a.boyWrist[0] * 100}%`, top: `${a.boyWrist[1] * 100}%` }}
        >
          <span className={styles.wristDot} data-on={mode === 'with' && turned} />
        </Pulse>
      </div>

      <div className={styles.toggle} role="group">
        {(['without', 'with'] as const).map((k) => (
          <button key={k} type="button" className={styles.option} aria-pressed={mode === k} onClick={() => choose(k)}>
            <T t={site.problem[k]} />
          </button>
        ))}
      </div>

      <ul className={styles.lines}>
        {site.problem.lines.map((l, i) => (
          <T key={i} t={l} as="li" />
        ))}
      </ul>

      <p className={styles.stat}>
        <T t={stat.value} className={styles.statValue} />
        {stat.sourceUrl.text ? (
          <a href={stat.sourceUrl.text} target="_blank" rel="noopener noreferrer" className={styles.source}>
            <T t={stat.sourceName} />
          </a>
        ) : (
          <T t={stat.sourceName} className={styles.source} />
        )}
      </p>
    </div>
  );
}
