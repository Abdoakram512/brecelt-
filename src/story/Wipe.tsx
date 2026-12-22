import { useEffect, useRef, useState } from 'react';
import { site } from '../content/site';
import { playSound } from '../core/sound';
import { isSideBySide } from '../core/viewport';
import { CUTS, cutHalf, story } from './chapters';
import { fill } from './fill';
import { useStory } from './state';
import styles from './Wipe.module.css';

const HALVES = CUTS.map((c) => cutHalf(c.at));
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * The ripple between worlds. Scroll-scrubbed (so it plays backwards too): three rings, sun,
 * mint and ink, swell out of the subject until the ink one covers the screen; the next world's
 * title shows; then a hole opens from the same point onto the new world. The camera jumps
 * while the screen is covered (hold keys in world/layout.ts).
 */
export function Wipe() {
  const root = useRef<HTMLDivElement>(null);
  const rings = useRef<Array<HTMLSpanElement | null>>([]);
  const card = useRef<HTMLDivElement>(null);
  const [cut, setCut] = useState(0);
  const visitor = useStory((s) => s.visitor.trim());

  useEffect(() => {
    let raf = 0;
    let shown = -1;
    let inside = false;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const el = root.current;
      if (!el) return;
      const p = story.smooth;
      let k = -1;
      let t = 0;
      for (let i = 0; i < CUTS.length; i++) {
        const { at } = CUTS[i]!;
        const h = HALVES[i]!;
        if (p > at - h.before && p < at + h.after) {
          k = i;
          t = p < at ? (p - at) / h.before : (p - at) / h.after; // -1 … 0 … 1
          break;
        }
      }
      if (k < 0) {
        if (el.dataset.on !== 'false') el.dataset.on = 'false';
        inside = false;
        return;
      }
      el.dataset.on = 'true';
      // a soft whoosh as the rings start to swell, whichever way the visitor scrolls
      if (!inside) {
        inside = true;
        playSound('A8');
      }
      if (k !== shown) {
        shown = k;
        setCut(k);
      }
      // where the subject is: left of centre on side-by-side screens, upper middle on stacked portrait
      const wide = isSideBySide(innerWidth, innerHeight);
      const ox = wide ? innerWidth * 0.37 : innerWidth * 0.5;
      const oy = wide ? innerHeight * 0.5 : innerHeight * 0.32;
      const far = Math.hypot(Math.max(ox, innerWidth - ox), Math.max(oy, innerHeight - oy)) + 8;
      el.style.setProperty('--ox', `${ox.toFixed(0)}px`);
      el.style.setProperty('--oy', `${oy.toFixed(0)}px`);
      el.style.setProperty('--far', `${far.toFixed(0)}px`);
      // cover: t -1 → -0.4, the rings swell one after another (the ink one is full at -0.4)
      const c = clamp01(t + 1);
      rings.current.forEach((r, j) => {
        if (!r) return;
        const s = ease(c / (0.42 + j * 0.09));
        r.style.transform = `translate(-50%, -50%) scale(${s.toFixed(4)})`;
      });
      // uncover: after a beat on the title (t 0 → 0.3), a hole opens from the subject
      const hole = ease((t - 0.3) / 0.7) * far;
      el.style.setProperty('--hole', `${hole.toFixed(1)}px`);
      // the title: there while the screen is fully covered
      const o = clamp01((c - 0.5) / 0.12) * (1 - clamp01((t - 0.22) / 0.12));
      if (card.current) {
        card.current.style.opacity = o.toFixed(3);
        card.current.style.transform = `scale(${(0.94 + 0.06 * o).toFixed(4)})`;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const key = CUTS[cut]!.key;
  return (
    <div ref={root} className={styles.wipe} data-on="false" aria-hidden="true">
      <span ref={(e) => void (rings.current[0] = e)} className={styles.ring} data-tone="sun" />
      <span ref={(e) => void (rings.current[1] = e)} className={styles.ring} data-tone="mint" />
      <span ref={(e) => void (rings.current[2] = e)} className={styles.ring} data-tone="ink" />
      <div ref={card} className={styles.card}>
        <ol className={styles.dots}>
          {CUTS.map((c, i) => (
            <li key={c.key} data-on={i <= cut} />
          ))}
        </ol>
        <p className={styles.line}>{fill(site.story.cuts[key], visitor)}</p>
      </div>
    </div>
  );
}
