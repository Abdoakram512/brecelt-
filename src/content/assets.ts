/**
 * Asset map: code → path(s). The v2 story is drawn in 3D, so the only files are sounds and
 * two stills. (The bracelet is procedural Three.js; the scenes are Kenney CC0 models in public/models.)
 */

type Base = {
  code: string;
  /** What the asset shows — from the plan's asset table. */
  note: string;
  placeholder: boolean;
};

export type AudioAsset = Base & {
  kind: 'audio';
  mp3: string;
  webm: string;
  /** Rough length in seconds (used for the silent placeholder). */
  seconds: number;
  loop?: boolean;
};

export type StillAsset = Base & {
  kind: 'still';
  src: string;
  width: number;
  height: number;
};

export type Asset = AudioAsset | StillAsset;

const snd = (code: string, note: string, seconds: number, loop = false, placeholder = true): AudioAsset => ({
  kind: 'audio',
  code,
  note,
  placeholder,
  mp3: `/audio/${code}.mp3`,
  webm: `/audio/${code}.webm`,
  seconds,
  loop,
});

export const AUDIO = {
  A1: snd('A1', 'Bracelet wake-up', 1, false, false),
  A2: snd('A2', 'Tile tap', 0.2, false, false),
  A3: snd('A3', 'Message sent (journey start)', 0.6, false, false),
  A4: snd('A4', 'Notification arrives (mother’s phone)', 0.8, false, false),
  A5: snd('A5', 'Vibration pattern 1 — message from the parents', 0.4, false, false),
  A6: snd('A6', 'Vibration pattern 2 — school alert', 1, false, false),
  A7: snd('A7', 'Vibration pattern 3 — important reminder', 1.1, false, false),
  A8: snd('A8', 'Zoom movement', 2, false, false),
  A9: snd('A9', 'Bracelet coming apart (Inside)', 1, false, false),
  A10: snd('A10', 'Mother’s call «يا حبيبي… يا حبيبي، تعالى… الأكل جاهز» — muffled live by the call chapter, clear in light', 5.2, false, false),
  A11: snd('A11', 'Signature — three dots', 0.6, false, false),
  A12: snd('A12', 'Background music loop', 60, true, false),
} as const;

export const STILLS = {
  OG: { kind: 'still', code: 'OG', note: 'Share image: the light chapter shot at 1200×630', placeholder: false, src: '/media/og.png', width: 1200, height: 630 },
  POSTER: { kind: 'still', code: 'POSTER', note: 'Still of the model shown until Three.js loads (<100KB)', placeholder: false, src: '/media/poster.webp', width: 1200, height: 1200 },
} as const satisfies Record<string, StillAsset>;

export type AudioCode = keyof typeof AUDIO;
export type StillCode = keyof typeof STILLS;

export const ALL_ASSETS: readonly Asset[] = [
  ...Object.values(AUDIO),
  ...Object.values(STILLS),
];

