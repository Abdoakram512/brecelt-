/**
 * The story, in order. Each chapter is one tall DOM section; scrolling through it moves
 * `story.p` from its index to index + 1. The 3D world reads `story.p` every frame.
 *
 *   silence → call → number → build → light → haptics → journey → inside → team
 */
export const CHAPTERS = ['silence', 'call', 'number', 'build', 'light', 'haptics', 'journey', 'inside', 'team'] as const;
export type ChapterId = (typeof CHAPTERS)[number];

/** Section height in viewport heights: how long each chapter lasts under the scroll. */
export const CHAPTER_VH: Record<ChapterId, number> = {
  silence: 160,
  call: 320,
  number: 200,
  build: 260,
  light: 320,
  haptics: 180,
  journey: 560,
  inside: 280,
  team: 260,
};

/** Live scroll state, written by the scroll driver, read by the 3D world every frame (no React re-render). */
export const story = {
  /** 0 … CHAPTERS.length: integer part = chapter index, fraction = progress inside it. */
  p: 0,
  /** Smoothed p, eased towards `p` every frame by the world (so the camera glides). */
  smooth: 0,
};

export function chapterIndex(id: ChapterId): number {
  return CHAPTERS.indexOf(id);
}

/** Progress (0..1) inside chapter `id` for a given p; < 0 before it, > 1 after it. */
export function local(p: number, id: ChapterId): number {
  return p - chapterIndex(id);
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Maps x from [a, b] to [0, 1], clamped. */
export const range = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);

/** Old hash links (#problem, #journey …) land on the matching chapter. */
export const HASH_TO_CHAPTER: Record<string, ChapterId> = {
  problem: 'call',
  journey: 'journey',
  haptics: 'haptics',
  inside: 'inside',
  team: 'team',
  support: 'team',
};
