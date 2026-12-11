import { Suspense, lazy, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { gsap } from 'gsap';
import { ErrorBoundary, hasWebGL } from '../components/ErrorBoundary';
import { Icon } from '../components/Icon';
import { T } from '../components/Text';
import { site } from '../content/site';
import { team } from '../content/team';
import { useReducedMotion } from '../core/media';
import { DUR } from '../core/motion';
import type { Pick } from '../three/TeamStage';
import styles from './Team.module.css';

const TeamStage = lazy(() => import('../three/TeamStage'));

/**
 * The team, engraved on the strap: the same model turns slowly with the students'
 * names cut into the band and the supervisor's on the clasp. Drag to turn it; tap a
 * name (on the strap or in the list) to light it up and show it in a large card.
 * The names are also a plain list — for screen readers and without WebGL.
 */
export default function Team() {
  const reduced = useReducedMotion();
  const [no3d, setNo3d] = useState(() => !hasWebGL());
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState<Pick | null>(null);
  const [focus, setFocus] = useState<{ target: Pick; seq: number } | null>(null);
  const dragDelta = useRef(0);
  const dragging = useRef(false);
  const lastX = useRef(0);
  const card = useRef<HTMLDivElement>(null);
  const names = useMemo(() => team.students.map((s) => s.text), []);

  const pick = (p: Pick, turn: boolean) => {
    setPicked(p);
    if (turn) setFocus((f) => ({ target: p, seq: (f?.seq ?? 0) + 1 }));
  };

  // drag to turn (window listeners, so the canvas still gets taps on names)
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    lastX.current = e.clientX;
    const move = (ev: globalThis.PointerEvent) => {
      const dx = ev.clientX - lastX.current;
      lastX.current = ev.clientX;
      if (Math.abs(dx) > 0) {
        dragging.current = true;
        dragDelta.current += dx * 0.008;
      }
    };
    const up = () => {
      dragging.current = false;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  // the card: appears with the pulse duration; Esc closes it before the section
  useEffect(() => {
    if (picked === null) return;
    if (card.current) gsap.fromTo(card.current, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: DUR.pulse, ease: 'back.out(1.6)' });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      setPicked(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [picked]);

  const pickedName = picked === null ? null : picked === 'supervisor' ? team.supervisor.name : team.students[picked];

  return (
    <div className={styles.wrap}>
      {!no3d && (
        <div className={styles.stage} onPointerDown={onDown} aria-hidden="true">
          <ErrorBoundary fallback={null} onError={() => setNo3d(true)}>
            <Suspense fallback={null}>
              <TeamStage
                names={names}
                supervisor={team.supervisor.name.text}
                highlight={typeof picked === 'number' ? picked : -1}
                focus={focus}
                onPick={(p) => pick(p, false)}
                dragDelta={dragDelta}
                dragging={dragging}
                paused={reduced}
                onReady={() => setReady(true)}
              />
            </Suspense>
          </ErrorBoundary>
          {!ready && <div className={styles.loading} />}
          <span className={styles.hint}>
            <Icon name="drag" size={24} strokeWidth={2} />
          </span>
        </div>
      )}

      {pickedName && (
        <div ref={card} className={`card ${styles.card}`} role="dialog" aria-labelledby="team-card-name">
          <button type="button" className={styles.close} onClick={() => setPicked(null)} aria-label={site.ui.close.text} title={site.ui.close.text}>
            <Icon name="close" size={22} strokeWidth={2.2} />
          </button>
          <T t={pickedName} as="p" id="team-card-name" className={styles.cardName} />
          {picked === 'supervisor' && <T t={team.supervisor.role} as="p" className={styles.cardRole} />}
        </div>
      )}

      <div className={styles.lists}>
        <ul className={styles.names}>
          {team.students.map((s, i) => (
            <li key={i}>
              <button type="button" className={styles.nameBtn} aria-pressed={picked === i} onClick={() => pick(i, true)}>
                <T t={s} />
              </button>
            </li>
          ))}
        </ul>
        <div className={styles.supervisor}>
          <button type="button" className={styles.nameBtn} aria-pressed={picked === 'supervisor'} onClick={() => pick('supervisor', true)}>
            <T t={team.supervisor.name} />
          </button>
          <T t={team.supervisor.role} className={styles.role} />
        </div>
        <p className={styles.college}>
          <T t={site.project.name} /> · <T t={site.project.college} />
        </p>
      </div>
    </div>
  );
}
