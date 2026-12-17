import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CHAPTERS, story, type ChapterId } from '../story/chapters';
import { prefersReducedMotion } from './motion';

gsap.registerPlugin(ScrollTrigger);

/**
 * Smooth scroll (Lenis) driven by GSAP's ticker, so ScrollTrigger and Lenis share one clock.
 * Reduced motion: native scrolling, no smoothing.
 */
let lenis: Lenis | null = null;

export function startScroll(): () => void {
  if (!prefersReducedMotion()) {
    lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1.25, touchMultiplier: 1.7 });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis?.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis?.destroy();
      lenis = null;
    };
  }
  return () => undefined;
}

/** Move the page by `px` right now (autoplay), through Lenis when it drives the scroll. */
export function scrollByNow(px: number): number {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const from = lenis ? lenis.targetScroll : window.scrollY;
  const to = Math.min(max, Math.max(0, from + px));
  if (lenis) lenis.scrollTo(to, { immediate: true, force: true });
  else window.scrollTo(0, to);
  return max - to;
}

/** Hold the page still (the opening screen) or let it scroll again. */
export function setScrollLocked(locked: boolean): void {
  if (lenis) {
    if (locked) lenis.stop();
    else lenis.start();
  }
  document.documentElement.style.overflow = locked ? 'hidden' : '';
}

function sectionOf(id: ChapterId): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-chapter="${id}"]`);
}

/** Scroll to the start of a chapter (or `at` 0..1 inside it). */
export function scrollToChapter(id: ChapterId, at = 0, immediate = false): void {
  const el = sectionOf(id);
  if (!el) return;
  const top = el.offsetTop + at * Math.max(0, el.offsetHeight - window.innerHeight);
  if (lenis) lenis.scrollTo(top, { immediate, duration: immediate ? 0 : 1.6 });
  else window.scrollTo({ top, behavior: immediate ? 'auto' : 'smooth' });
}

/** One ScrollTrigger per chapter section writes story.p; returns a cleanup. */
export function trackChapters(onChapter: (id: ChapterId) => void): () => void {
  let current: ChapterId | null = null;
  const triggers = CHAPTERS.map((id, i) =>
    ScrollTrigger.create({
      trigger: sectionOf(id),
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        story.p = i + self.progress;
      },
      onToggle: (self) => {
        if (self.isActive && current !== id) {
          current = id;
          onChapter(id);
        }
      },
    }),
  );
  ScrollTrigger.refresh();
  return () => triggers.forEach((t) => t.kill());
}

/** Presentation mode: ←/→ (and PageUp/PageDown with a clicker) jump chapter by chapter. */
export function chapterKeys(): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [contenteditable]')) return;
    // RTL: the story reads right → left, so ← is "next"
    const next = e.key === 'ArrowLeft' || e.key === 'PageDown';
    const prev = e.key === 'ArrowRight' || e.key === 'PageUp';
    if (!next && !prev) return;
    e.preventDefault();
    const i = Math.floor(story.p + 0.001);
    const target = next ? Math.min(CHAPTERS.length - 1, i + 1) : story.p - i > 0.05 ? i : Math.max(0, i - 1);
    const id = CHAPTERS[target];
    if (id) scrollToChapter(id);
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}
