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

/**
 * Sound files. The bracelet's own sounds (A1–A9, A11: wake, taps, the three vibration patterns,
 * the signature…) are not files: they are played live in one key by core/synth.ts.
 */
export const AUDIO = {
  A10: snd('A10', 'Mother’s call «آدم!… يا آدم! تعالى، الأكل جاهز» (voice: Seham) — muffled live by the call chapter, clear in light', 3.84, false, false),
  A12: snd('A12', 'Music loop: kalimba, nylon guitar, frame drum, a touch of oud', 60, true, false),
  A13: snd('A13', 'Kitchen room tone loop: a pot simmering, a spoon, the street through the window', 12, true, false),
  A14: snd('A14', 'Schoolyard loop: children far away, birds, the city', 12, true, false),
} as const;

export const STILLS = {
  OG: { kind: 'still', code: 'OG', note: 'Share image: the light chapter shot at 1200×630', placeholder: false, src: '/media/og.png', width: 1200, height: 630 },
  POSTER: { kind: 'still', code: 'POSTER', note: 'Still of the model shown until Three.js loads (<100KB)', placeholder: false, src: '/media/poster.webp', width: 1200, height: 1200 },
} as const satisfies Record<string, StillAsset>;

export type FileCode = keyof typeof AUDIO;
export type AudioCode = FileCode | import('../core/synth').SynthCode;
export type StillCode = keyof typeof STILLS;

export const ALL_ASSETS: readonly Asset[] = [
  ...Object.values(AUDIO),
  ...Object.values(STILLS),
];

