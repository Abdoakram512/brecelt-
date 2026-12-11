import { Suspense, lazy, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ErrorBoundary, hasWebGL } from '../components/ErrorBoundary';
import { Icon } from '../components/Icon';
import { T } from '../components/Text';
import { site } from '../content/site';
import { todo } from '../content/types';
import { playSound } from '../core/sound';
import type { PartLabel } from '../three/InsideStage';
import styles from './Inside.module.css';

const InsideStage = lazy(() => import('../three/InsideStage'));

const UNKNOWN_STAGE = todo('v1 or later?');

/**
 * Inside the bracelet (for the funder): dragging pulls the same model apart — screen,
 * vibration motor, LED ring, battery, connectivity chip, strap — each labelled with
 * «النسخة الأولى» or «تطوير لاحق». Below: what v1 covers and what comes later.
 */
export default function Inside() {
  const [exploded, setExploded] = useState(0);
  const [ready, setReady] = useState(false);
  const [no3d, setNo3d] = useState(() => !hasWebGL());
  const drag = useRef<{ x: number; e: number } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const labelEls = useRef<Array<HTMLElement | null>>([]);

  const labels: PartLabel[] = useMemo(
    () =>
      site.inside.parts.map((p) => {
        const st = p.stage.value;
        const chip = st === 'v1' ? site.inside.chips.v1 : st === 'later' ? site.inside.chips.later : UNKNOWN_STAGE;
        return {
          part: p.mesh,
          name: p.name.text,
          chip: chip.text,
          chipKind: st ?? 'unknown',
          placeholder: p.stage.placeholder || p.name.placeholder,
        };
      }),
    [],
  );

  const set = (v: number) => {
    const next = Math.min(1, Math.max(0, v));
    if (exploded < 0.02 && next >= 0.02) playSound('A9');
    setExploded(next);
  };

  // RTL: dragging towards the right pulls it apart, back to the left puts it together
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, e: exploded };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const dr = drag.current;
    const el = stageRef.current;
    if (!dr || !el) return;
    set(dr.e + ((e.clientX - dr.x) / el.clientWidth) * 1.6);
  };
  const onUp = () => {
    drag.current = null;
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: 0.1, ArrowUp: 0.1, ArrowRight: -0.1, ArrowDown: -0.1, Home: -1, End: 1 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    set(exploded + step);
  };

  return (
    <div className={styles.wrap}>
      <div
        ref={stageRef}
        className={styles.stage}
        role="slider"
        tabIndex={0}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(exploded * 100)}
        aria-label={site.board.tiles.inside.text}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
      >
        {!no3d && (
          <ErrorBoundary fallback={null} onError={() => setNo3d(true)}>
            <Suspense fallback={null}>
              <InsideStage exploded={exploded} labels={labels} labelEls={labelEls} onReady={() => setReady(true)} />
            </Suspense>
          </ErrorBoundary>
        )}
        {(!ready || no3d) && <div className={styles.loading} aria-hidden="true" />}
        {!no3d && (
          <div className={styles.labels} aria-hidden="true">
            {labels.map((l, i) => (
              <div
                key={l.part}
                ref={(el) => {
                  labelEls.current[i] = el;
                }}
                className={styles.label}
                data-show={ready && exploded > 0.35}
                data-chip={l.chipKind}
              >
                <span className={styles.name}>{l.name}</span>
                <span className={styles.chip} data-chip={l.chipKind} data-placeholder={import.meta.env.DEV && l.placeholder ? 'true' : undefined}>
                  {l.chip}
                </span>
              </div>
            ))}
          </div>
        )}
        <span className={styles.hint} data-hide={exploded > 0.08} aria-hidden="true">
          <Icon name="drag" size={26} strokeWidth={2} />
        </span>
      </div>

      {/* the parts as plain text too (screen readers, no WebGL) */}
      <ul className={styles.partList}>
        {labels.map((l) => (
          <li key={l.part}>
            <span>{l.name}</span>
            <span className={styles.chip} data-chip={l.chipKind} data-placeholder={import.meta.env.DEV && l.placeholder ? 'true' : undefined}>
              {l.chip}
            </span>
          </li>
        ))}
      </ul>

      <div className={styles.scope}>
        <div className={`card ${styles.scopeCard}`}>
          <T t={site.inside.chips.v1} as="h2" className={styles.scopeTitle} data-chip="v1" />
          <ul>
            {site.inside.v1List.map((t, i) => (
              <T key={i} t={t} as="li" />
            ))}
          </ul>
        </div>
        <div className={`card ${styles.scopeCard}`}>
          <T t={site.inside.chips.later} as="h2" className={styles.scopeTitle} data-chip="later" />
          <ul>
            {site.inside.laterList.map((t, i) => (
              <T key={i} t={t} as="li" />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
