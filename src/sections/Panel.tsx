import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import { Icon } from '../components/Icon';
import { T } from '../components/Text';
import { site } from '../content/site';
import type { Txt } from '../content/types';
import { DUR, prefersReducedMotion } from '../core/motion';
import { BOARD, type SectionId } from './boardLayout';
import styles from './Panel.module.css';

gsap.registerPlugin(Flip);

type Props = {
  id: SectionId;
  title: Txt;
  /** The tile that opened it (the panel grows out of it with Flip.fit); null = direct link. */
  from: HTMLElement | null;
  closing: boolean;
  onBack: () => void;
  onClosed: () => void;
  children: ReactNode;
};

/** A section: grows out of its tile (GSAP Flip), always has a back button, Esc closes it. */
export function Panel({ id, title, from, closing, onBack, onClosed, children }: Props) {
  const root = useRef<HTMLElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    const content = inner.current;
    if (!el || !content) return;
    const reduced = prefersReducedMotion();
    const tl = gsap.timeline({ onComplete: () => heading.current?.focus({ preventScroll: true }) });
    if (from && from.isConnected && !reduced) {
      // Flip.fit gives the transform that lays the panel exactly over the tile; animate from it.
      const fit = Flip.fit(el, from, { getVars: true, scale: true }) as gsap.TweenVars;
      tl.from(el, { ...fit, backgroundColor: from.style.getPropertyValue('--tone') || '#FFFFFF', duration: DUR.zoom, ease: 'power3.inOut' });
      tl.fromTo(content, { opacity: 0 }, { opacity: 1, duration: DUR.pulse, ease: 'power1.out' }, DUR.zoom - DUR.pulse * 0.5);
    } else {
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: reduced ? DUR.press : DUR.pulse, ease: 'power1.out' });
    }
    return () => {
      // revert (not just kill) so a re-run — e.g. React StrictMode in dev — measures the real layout
      tl.revert();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!closing || !root.current) return;
    const tween = gsap.to(root.current, { opacity: 0, duration: DUR.pulse, ease: 'power1.in', onComplete: onClosed });
    return () => {
      tween.kill();
    };
  }, [closing, onClosed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);

  return (
    <section
      ref={root}
      className={styles.panel}
      data-flip-id={id}
      aria-labelledby={`h-${id}`}
      data-section={id}
      style={{ ['--tone' as string]: BOARD.find((b) => b.id === id)?.tone }}
    >
      <div ref={inner} className={styles.inner}>
        <header className={styles.top}>
          <button type="button" className={styles.back} onClick={onBack}>
            <Icon name="back" size={20} strokeWidth={2.2} />
            <T t={site.board.back} />
          </button>
          <T t={title} as="h1" id={`h-${id}`} className={styles.title} tabIndex={-1} ref={heading} />
        </header>
        {children}
      </div>
    </section>
  );
}
