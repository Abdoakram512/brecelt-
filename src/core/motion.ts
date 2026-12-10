import { gsap } from 'gsap';

/**
 * The only three durations used anywhere in the site (seconds).
 * press: taps & small interactions · pulse: light pulse & cards appearing ·
 * zoom: zooms & moving between sections. Mirrored as CSS vars in global.css.
 */
export const DUR = {
  press: 0.2,
  pulse: 0.6,
  zoom: 1.2,
} as const;

export type Duration = (typeof DUR)[keyof typeof DUR];

/**
 * One shared spring for every press (damped harmonic oscillator, normalised to
 * t ∈ [0,1]). Overshoots a little and settles — feels like a rubber key.
 */
const ZETA = 0.42; // damping ratio (<1 → slight bounce)
const OMEGA = 13; // natural frequency over the normalised timeline
const OMEGA_D = OMEGA * Math.sqrt(1 - ZETA * ZETA);

export const springEase = (t: number): number => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const decay = Math.exp(-ZETA * OMEGA * t);
  return 1 - decay * (Math.cos(OMEGA_D * t) + ((ZETA * OMEGA) / OMEGA_D) * Math.sin(OMEGA_D * t));
};

export const PRESS_SCALE = 0.93;

/** Key goes down (press duration), then springs back up (pulse duration to let it settle). */
export function pressDown(target: gsap.TweenTarget): gsap.core.Tween {
  return gsap.to(target, { scale: PRESS_SCALE, duration: DUR.press, ease: 'power2.out', overwrite: 'auto' });
}

export function pressUp(target: gsap.TweenTarget): gsap.core.Tween {
  if (prefersReducedMotion()) {
    return gsap.to(target, { scale: 1, duration: DUR.press, ease: 'power1.out', overwrite: 'auto' });
  }
  return gsap.to(target, { scale: 1, duration: DUR.pulse, ease: springEase, overwrite: 'auto' });
}

/** Full tap: down + spring up. */
export function pressTap(target: gsap.TweenTarget): gsap.core.Timeline {
  const tl = gsap.timeline();
  tl.add(pressDown(target)).add(pressUp(target));
  return tl;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}
