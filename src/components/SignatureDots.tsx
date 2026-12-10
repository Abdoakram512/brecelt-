import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { patternBeats } from '../core/haptics';
import { prefersReducedMotion } from '../core/motion';
import styles from './SignatureDots.module.css';

type Props = {
  /** Dot diameter in px. */
  size?: number;
  color?: string;
  /** Stop the loop (e.g. once the bracelet wakes). */
  paused?: boolean;
  className?: string;
  label?: string;
};

/** Rest between two "messages", in seconds. */
const REST = 1.4;

/**
 * The project's mark: three dots pulsing in the «message from the parents» rhythm
 * (two short beats, then rest). Same rhythm as the vibration pattern `parent`.
 */
export function SignatureDots({ size = 10, color = 'var(--yellow)', paused = false, className, label }: Props) {
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || paused || prefersReducedMotion()) return;
    const dots = el.querySelectorAll<HTMLElement>('[data-dot]');
    const tl = gsap.timeline({ repeat: -1, repeatDelay: REST });
    patternBeats('parent').forEach(([startMs, durMs]) => {
      const t = startMs / 1000;
      const half = durMs / 2000;
      tl.to(dots, { scale: 1.45, opacity: 1, duration: half, ease: 'power2.out', stagger: 0.03 }, t).to(
        dots,
        { scale: 1, opacity: 0.55, duration: half, ease: 'power2.in', stagger: 0.03 },
        t + half,
      );
    });
    return () => {
      tl.kill();
      gsap.set(dots, { clearProps: 'transform,opacity' });
    };
  }, [paused]);

  return (
    <span
      ref={root}
      className={[styles.dots, className].filter(Boolean).join(' ')}
      style={{ ['--dot' as string]: `${size}px`, ['--dot-color' as string]: color }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span data-dot className={styles.dot} />
      <span data-dot className={styles.dot} />
      <span data-dot className={styles.dot} />
    </span>
  );
}
