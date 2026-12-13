import { useEffect, useRef, type CSSProperties } from 'react';
import { Icon } from '../components/Icon';
import { T } from '../components/Text';
import { site } from '../content/site';
import { scrollToChapter } from '../core/scroll';
import { BOARD, type SectionId } from '../sections/boardLayout';
import { CHAPTERS, story, type ChapterId } from './chapters';
import { useStory } from './state';
import styles from './MiniBoard.module.css';

/** Where each tile of the bracelet's board jumps to in the story (and how far into it). */
const JUMP: Record<SectionId, [ChapterId, number]> = {
  problem: ['call', 0.1],
  journey: ['journey', 0.02],
  inside: ['inside', 0.3],
  team: ['team', 0.2],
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
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (bar.current) bar.current.style.transform = `scaleX(${(story.p / CHAPTERS.length).toFixed(4)})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const active = OWNER[chapter];
  return (
    <>
      <div className={styles.progress} aria-hidden="true">
        <div ref={bar} className={styles.fill} />
      </div>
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
