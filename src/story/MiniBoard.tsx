import { useEffect, useRef, type CSSProperties } from 'react';
import { Icon } from '../components/Icon';
import { T } from '../components/Text';
import { site } from '../content/site';
import { scrollToChapter } from '../core/scroll';
import { BOARD, type SectionId } from '../sections/boardLayout';
import { CHAPTERS, CHAPTER_VH, story, type ChapterId } from './chapters';
import { useStory } from './state';
import styles from './MiniBoard.module.css';

/** Where each tile of the bracelet's board jumps to in the story (and how far into it). */
const JUMP: Record<SectionId, [ChapterId, number]> = {
  problem: ['call', 0.1],
  journey: ['journey', 0.02],
  inside: ['inside', 0.3],
  team: ['team', 0.08],
  support: ['together', 0.05],
};

const OWNER: Partial<Record<ChapterId, SectionId>> = {
  call: 'problem',
  number: 'problem',
  build: 'inside',
  light: 'problem',
  haptics: 'journey',
  journey: 'journey',
  inside: 'inside',
  team: 'team',
  together: 'support',
};

/**
 * The bracelet's needs-board, shrunk to a dock: the same five colour tiles jump to their
 * chapter. A thin bar shows how far through the story the visitor is.
 */
export function MiniBoard() {
  const chapter = useStory((s) => s.chapter);
  const fills = useRef<Array<HTMLSpanElement | null>>([]);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      fills.current.forEach((el, i) => {
        if (el) el.style.transform = `scaleX(${Math.min(1, Math.max(0, story.p - i)).toFixed(4)})`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const index = CHAPTERS.indexOf(chapter);
  const ar = (n: number) => n.toLocaleString('ar-EG');
  const active = OWNER[chapter];
  return (
    <>
      {/* the chapters as a rail: each one its own segment (as long as it scrolls), click to go there */}
      <nav className={styles.rail} aria-label={site.story.nav.text} data-hidden={chapter === 'silence'}>
        <div className={styles.segments}>
          {CHAPTERS.map((id, i) => (
            <button
              key={id}
              type="button"
              className={styles.segment}
              style={{ flexGrow: CHAPTER_VH[id] }}
              aria-label={site.story.rail[id].text}
              aria-current={id === chapter ? 'step' : undefined}
              onClick={() => scrollToChapter(id)}
            >
              <span
                ref={(el) => {
                  fills.current[i] = el;
                }}
              />
            </button>
          ))}
        </div>
        <p className={styles.now} aria-live="polite">
          <span className={styles.count}>
            {ar(index + 1)} / {ar(CHAPTERS.length)}
          </span>
          {site.story.rail[chapter].text}
        </p>
      </nav>
      <nav className={styles.dock} aria-label={site.story.nav.text} data-hidden={chapter === 'silence'}>
        {BOARD.map((b) => (
          <button
            key={b.id}
            type="button"
            className={styles.tile}
            style={{ '--tone': b.tone } as CSSProperties}
            aria-current={active === b.id ? 'step' : undefined}
            onClick={() => scrollToChapter(...JUMP[b.id])}
          >
            <Icon name={b.icon} size={22} strokeWidth={2.4} />
            <T t={b.label} className={styles.label} />
          </button>
        ))}
      </nav>
    </>
  );
}
