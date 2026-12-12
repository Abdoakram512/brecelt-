import { forwardRef, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { gsap } from 'gsap';
import { Icon } from '../components/Icon';
import { T } from '../components/Text';
import { DUR, pressDown, pressUp } from '../core/motion';
import { signal } from '../core/signal';
import { BOARD, type SectionId } from './boardLayout';
import styles from './Board.module.css';

type Props = {
  style?: CSSProperties;
  className?: string;
  onOpen: (id: SectionId, el: HTMLElement) => void;
};

/** Arrow-key neighbours in the RTL 2×2 grid + bar (0 top-right, 1 top-left, 2 bottom-right, 3 bottom-left, 4 bar). */
const NEXT: Record<string, number[]> = {
  ArrowLeft: [1, 1, 3, 3, 4],
  ArrowRight: [0, 0, 2, 2, 4],
  ArrowDown: [2, 3, 4, 4, 4],
  ArrowUp: [0, 1, 0, 1, 2],
};

/**
 * The needs-board, as real buttons pinned exactly over the bracelet's screen.
 * Press = spring down/up + gold glow + A2 + signal; then the section opens from the tile.
 */
export const Board = forwardRef<HTMLElement, Props>(function Board({ style, className, onOpen }, ref) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const map = NEXT[e.key];
    if (!map) return;
    const i = buttons.current.findIndex((b) => b === document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    buttons.current[map[i] ?? i]?.focus();
  };

  const activate = (id: SectionId, el: HTMLButtonElement) => {
    el.classList.add(styles.pressed ?? '');
    gsap.delayedCall(DUR.pulse, () => el.classList.remove(styles.pressed ?? ''));
    signal('parent', { sound: 'A2' });
    // let the press read before the section grows out of the tile
    gsap.delayedCall(DUR.press, () => onOpen(id, el));
  };

  return (
    <nav ref={ref} className={[styles.board, className].filter(Boolean).join(' ')} style={style} onKeyDown={onKey}>
      {BOARD.map((item, i) => (
        <button
          key={item.id}
          ref={(el) => {
            buttons.current[i] = el;
          }}
          type="button"
          data-flip-id={item.id}
          data-tile
          className={item.id === 'support' ? styles.bar : styles.tile}
          style={{
            ['--tone' as string]: item.tone,
            left: `${item.box[0] * 100}%`,
            top: `${item.box[1] * 100}%`,
            width: `${item.box[2] * 100}%`,
            height: `${item.box[3] * 100}%`,
          }}
          onPointerDown={(e) => pressDown(e.currentTarget)}
          onPointerUp={(e) => pressUp(e.currentTarget)}
          onPointerLeave={(e) => pressUp(e.currentTarget)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') pressDown(e.currentTarget);
          }}
          onKeyUp={(e) => {
            if (e.key === 'Enter' || e.key === ' ') pressUp(e.currentTarget);
          }}
          onClick={(e) => activate(item.id, e.currentTarget)}
        >
          <span className={styles.icon}>
            <Icon name={item.icon} size="100%" strokeWidth={2.2} />
          </span>
          <T t={item.label} className={styles.label} />
        </button>
      ))}
    </nav>
  );
});
