/**
 * The story, in order. Each chapter is one tall DOM section; scrolling through it moves
 * `story.p` from its index to index + 1. The 3D world reads `story.p` every frame.
 *
 *   silence → call → number → build → light → haptics → journey → inside → team → together
 */
export const CHAPTERS = ['silence', 'call', 'number', 'build', 'light', 'haptics', 'journey', 'inside', 'team', 'together'] as const;
export type ChapterId = (typeof CHAPTERS)[number];

/** Section height in viewport heights: how long each chapter lasts under the scroll. */
export const CHAPTER_VH: Record<ChapterId, number> = {
  silence: 130,
  call: 280,
  number: 220,
  build: 230,
  light: 300,
  haptics: 220,
  journey: 420,
  inside: 240,
  team: 560,
  together: 440,
};

/** Scroll (in vh) each side of a cut that the ripple takes to cover, and then to uncover, the screen. */
export const CUT_VH = 24;

/**
 * Cuts: where the story moves from one toy world to another. Rings of colour ripple out of the
 * subject and cover the screen; the world's title shows; the camera jumps while covered (see the
 * hold keys in world/layout.ts); then the new world opens from the centre.
 */
export const CUTS = [
  { at: 2.0, key: 'number' },
  { at: 3.0, key: 'build' },
  { at: 4.3, key: 'light' },
  { at: 5.0, key: 'haptics' },
  { at: 6.0, key: 'journey' },
  { at: 7.0, key: 'inside' },
  { at: 9.0, key: 'together' },
] as const;
export type CutKey = (typeof CUTS)[number]['key'];

/** p-units each side of a cut (chapters scroll at different speeds, the ripple doesn't). */
export function cutHalf(at: number): { before: number; after: number } {
  const unit = (p: number) => {
    const id = CHAPTERS[Math.min(CHAPTERS.length - 1, Math.max(0, Math.floor(p)))]!;
    return CHAPTER_VH[id] - 100;
  };
  return { before: CUT_VH / unit(at - 1e-3), after: CUT_VH / unit(at + 1e-3) };
}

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
  support: 'together',
  together: 'together',
};

/** Camera keys for a cut: hold the old view until the screen is covered, arrive before it opens. */
export const holdBefore = (at: number) => at - 0.25 * cutHalf(at).before;
export const arriveAfter = (at: number) => at + 0.15 * cutHalf(at).after;

/** One-by-one spotlight range inside the `team` chapter (students 0..N-1, supervisor = N). */
export const TEAM_SPOT_START = 0.06;
export const TEAM_SPOT_END = 0.9;

export function teamSlotAt(slot: number, total: number): number {
  const clamped = Math.max(0, Math.min(total - 1, slot));
  return TEAM_SPOT_START + ((clamped + 0.5) / total) * (TEAM_SPOT_END - TEAM_SPOT_START);
}
