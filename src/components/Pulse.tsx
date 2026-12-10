import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { gsap } from 'gsap';
import { DUR, prefersReducedMotion } from '../core/motion';
import { onSignal, type SignalEvent, type SignalKind } from '../core/signal';
import styles from './Pulse.module.css';

type Props = {
  /** Which signals this pulse reacts to (default: all). */
  kinds?: readonly SignalKind[];
  /** Diameter of the halo's resting size. */
  size?: number | string;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
};

/**
 * The site's visual signature: a halo that grows and fades — one halo per beat of
 * the signal's vibration pattern, so the light keeps the same rhythm as the buzz.
 */
export function Pulse({ kinds, size = 160, children, className, style }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const core = useRef<HTMLDivElement>(null);
  const kindsKey = kinds?.join(',') ?? '*';

  useEffect(() => {
    const accept = kindsKey === '*' ? null : new Set(kindsKey.split(','));
    const calls: gsap.core.Tween[] = [];

    const fire = (e: SignalEvent) => {
      if (accept && !accept.has(e.kind)) return;
      const host = layer.current;
      if (!host) return;
      const reduced = prefersReducedMotion();

      if (core.current) {
        gsap.killTweensOf(core.current);
        gsap.fromTo(
          core.current,
          { backgroundColor: e.color.hex, opacity: 0.55 },
          { opacity: 0, duration: e.totalMs / 1000 + DUR.pulse, ease: 'power2.out' },
        );
      }

      // Reduced motion: a single soft glow instead of expanding rings.
      const beats = reduced ? e.beats.slice(0, 1) : e.beats;
      beats.forEach(([startMs]) => {
        calls.push(
          gsap.delayedCall(startMs / 1000, () => {
            const ring = document.createElement('span');
            ring.className = styles.ring ?? '';
            ring.style.borderColor = e.color.hex;
            ring.style.boxShadow = `0 0 24px 4px ${e.color.hex}, inset 0 0 24px 4px ${e.color.hex}`;
            host.appendChild(ring);
            gsap.fromTo(
              ring,
              reduced ? { scale: 1, opacity: 0.8 } : { scale: 0.7, opacity: 0.9 },
              {
                scale: reduced ? 1 : 2.1,
                opacity: 0,
                duration: DUR.pulse,
                ease: 'power2.out',
                onComplete: () => ring.remove(),
              },
            );
          }),
        );
      });
    };

    const off = onSignal(fire);
    return () => {
      off();
      calls.forEach((c) => c.kill());
    };
  }, [kindsKey]);

  return (
    <div
      className={[styles.wrap, className].filter(Boolean).join(' ')}
      style={{ ...style, ['--pulse-size' as string]: typeof size === 'number' ? `${size}px` : size }}
    >
      <div ref={layer} className={styles.layer} aria-hidden="true">
        <div ref={core} className={styles.core} />
      </div>
      {children}
    </div>
  );
}
