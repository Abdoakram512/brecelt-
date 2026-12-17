import { useEffect, useState } from 'react';
import { site } from '../content/site';
import { crowd, onCrowd } from '../core/crowd';
import { scrollByNow } from '../core/scroll';
import { CUTS, cutHalf, local, story } from './chapters';
import styles from './Autoplay.module.css';

/**
 * Pace, in viewport heights a second: a reading pace while words are on screen, quicker through
 * the stretches between them, steady through a cut so its ripple plays out.
 */
const READ = 19;
const BETWEEN = 38;
const CUT = 24;
/** At the shared light the story waits for the children to be lit (or this long). */
const WAIT_MS = 25_000;

let on = false;
const fns = new Set<(v: boolean) => void>();
export function setAutoplay(v: boolean): void {
  if (on === v) return;
  on = v;
  fns.forEach((fn) => fn(v));
}

/**
 * The story plays by itself: a button under the sound toggle scrolls it at a reading pace. It waits
 * at the shared light until everyone has lit the children, and stops for good at the end — or as
 * soon as the visitor scrolls, swipes or presses a key themselves.
 */
export function Autoplay() {
  const [playing, setPlaying] = useState(on);
  useEffect(() => {
    fns.add(setPlaying);
    return () => void fns.delete(setPlaying);
  }, []);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    let waitFrom = 0;
    let bloomed = false;
    const offCrowd = onCrowd((e) => {
      if (e.type === 'bloom') bloomed = true;
    });
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      // the shared light: wait here for the bloom
      const lt = local(story.p, 'together');
      const atLight = lt > 0.28 && lt < 0.34;
      if (atLight && !bloomed && !crowd.blooming) {
        waitFrom ||= now;
        if (now - waitFrom < WAIT_MS) {
          raf = requestAnimationFrame(tick);
          return;
        }
      }
      const p = story.p;
      const inCut = CUTS.some(({ at }) => {
        const h = cutHalf(at);
        return p > at - h.before && p < at + h.after;
      });
      const reading = !!document.querySelector('[data-beat][data-on="true"]');
      const pace = inCut ? CUT : reading ? READ : BETWEEN;
      const left = scrollByNow((pace / 100) * window.innerHeight * dt);
      if (left < 1) {
        setAutoplay(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // the visitor takes over
    const stop = () => setAutoplay(false);
    const key = (e: KeyboardEvent) => ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', ' ', 'Home', 'End'].includes(e.key) && stop();
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchmove', stop, { passive: true });
    window.addEventListener('keydown', key);
    return () => {
      cancelAnimationFrame(raf);
      offCrowd();
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchmove', stop);
      window.removeEventListener('keydown', key);
    };
  }, [playing]);

  const label = playing ? site.story.auto.pause.text : site.story.auto.play.text;
  return (
    <button type="button" className={styles.auto} data-on={playing} aria-pressed={playing} aria-label={label} title={label} onClick={() => setAutoplay(!playing)}>
      {playing ? (
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <rect x="6" y="5" width="4" height="14" rx="1.5" fill="currentColor" />
          <rect x="14" y="5" width="4" height="14" rx="1.5" fill="currentColor" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          {/* RTL: the story runs right to left, but "play" is a universal sign */}
          <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor" />
        </svg>
      )}
      <span className={styles.label}>{label}</span>
    </button>
  );
}
