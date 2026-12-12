import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ErrorBoundary, hasWebGL } from '../components/ErrorBoundary';
import { Pulse } from '../components/Pulse';
import { SignatureDots } from '../components/SignatureDots';
import { T } from '../components/Text';
import { STILLS } from '../content/assets';
import { site } from '../content/site';
import { DUR, prefersReducedMotion } from '../core/motion';
import { signal } from '../core/signal';
import type { ScreenRect } from '../three/HomeStage';
import { Board } from './Board';
import type { SectionId } from './boardLayout';
import styles from './Wake.module.css';

const HomeStage = lazy(() => import('../three/HomeStage'));

type Props = {
  /** Start awake (e.g. the visitor arrived on #problem). */
  initiallyAwake: boolean;
  /** A section covers the board: pause the 3D and make the board inert. */
  covered: boolean;
  onOpen: (id: SectionId, el: HTMLElement) => void;
};

/**
 * Wake + board. Daylight cream page, the bracelet asleep with the three dots under it.
 * A tap wakes it (A1, teal pulse), one line fades in, and the needs-board lights tile by tile.
 * Under 600px the bracelet grows until its screen is the phone's screen.
 */
export function Wake({ initiallyAwake, covered, onOpen }: Props) {
  const [awake, setAwake] = useState(initiallyAwake);
  const [ready, setReady] = useState(false);
  const [rect, setRect] = useState<ScreenRect | null>(null);
  const [no3d, setNo3d] = useState(() => !hasWebGL());
  const [revealed, setRevealed] = useState(initiallyAwake);
  const boardRef = useRef<HTMLElement>(null);

  const wake = useCallback(() => {
    if (awake) return;
    setAwake(true);
    signal('parent', { sound: 'A1' });
  }, [awake]);

  // Light the tiles one by one the first time the board is in place.
  const showBoard = awake && (rect !== null || no3d);
  useEffect(() => {
    if (!showBoard || revealed) return;
    const tiles = boardRef.current?.querySelectorAll<HTMLElement>('[data-tile]');
    if (!tiles?.length) return;
    setRevealed(true);
    if (prefersReducedMotion()) return;
    gsap.fromTo(
      tiles,
      { opacity: 0, scale: 0.86 },
      { opacity: 1, scale: 1, duration: DUR.pulse, ease: 'back.out(1.6)', stagger: 0.14, clearProps: 'transform,opacity' },
    );
  }, [showBoard, revealed]);

  const boardStyle = rect
    ? {
        // 1px bleed so no sliver of the 3D screen edge shows around the board
        left: rect.x - 1,
        top: rect.y - 1,
        width: rect.w + 2,
        height: rect.h + 2,
        ['--board-radius' as string]: `${rect.radius}px`,
      }
    : undefined;

  // where the 3D screen sits, so the headline can stand either side of it
  const homeStyle = rect
    ? { ['--scr-l' as string]: `${rect.x}px`, ['--scr-r' as string]: `${rect.x + rect.w}px` }
    : undefined;
  const [firstHalf, secondHalf] = splitLine(site.wake.line.text);

  return (
    <main className={styles.home} data-awake={awake} data-instant={initiallyAwake} data-no3d={no3d} inert={covered} style={homeStyle}>
      <div className={styles.flood} aria-hidden="true" />
      <T t={site.project.name} as="p" className={styles.name} aria-hidden="true" />

      <div aria-live="polite">
        {awake && (
          <h1 className={styles.headline}>
            <span className={`${styles.half} ${styles.first}`}>
              {firstHalf}
              {/* Lalezar draws «…» as a single dot; keep the pause readable */}
              <span className={styles.ellipsis}>…</span>
            </span>
            <span className={`${styles.half} ${styles.second}`}>{secondHalf}</span>
          </h1>
        )}
      </div>

      <Pulse size="min(58vmin, 520px)" className={styles.pulse}>
        <div className={styles.stage}>
          {!no3d && !ready && <img className={styles.poster} src={STILLS.POSTER.src} alt="" width={1200} height={1200} />}
          {!no3d && (
            <ErrorBoundary fallback={null} onError={() => setNo3d(true)}>
              <Suspense fallback={null}>
                <HomeStage awake={awake} paused={covered} onReady={() => setReady(true)} onScreenRect={setRect} />
              </Suspense>
            </ErrorBoundary>
          )}
          {showBoard && (
            <Board
              ref={boardRef}
              className={rect ? styles.boardPinned : styles.boardFallback}
              style={boardStyle}
              onOpen={onOpen}
            />
          )}
          {!awake && (
            <button type="button" className={styles.wakeHit} onClick={wake}>
              <span className={styles.dots}>
                <SignatureDots size={14} />
              </span>
              <T t={site.ui.wake} className={styles.wakeLabel} />
            </button>
          )}
        </div>
      </Pulse>

      <T t={site.project.name} as="p" className={styles.mark} aria-hidden="true" />
      {awake && <T t={site.wake.mobileLine} as="p" className={styles.mobileLine} />}
    </main>
  );
}

/** «ماما بتنادي… وهو مش سامع» → two halves around the ellipsis (the pause in the call). */
function splitLine(text: string): [string, string] {
  const i = text.indexOf('…');
  if (i < 0) return [text, ''];
  return [text.slice(0, i).trim(), text.slice(i + 1).trim()];
}
