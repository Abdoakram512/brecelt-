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
 * Sound files — all generated with ElevenLabs (SFX, Egyptian voice, music and room ambience).
 * WebAudio synthesis in core/synth.ts remains as an instant fallback and powers the live crowd notes.
 */
export const AUDIO = {
  A1: snd('A1', 'Bracelet wake chime: warm rising shimmer (ElevenLabs SFX)', 1.2, false, false),
  A2: snd('A2', 'Tile tap: crisp warm wooden/silicone pop (ElevenLabs SFX)', 0.5, false, false),
  A3: snd('A3', 'Message sent: rising airy whoosh with sparkle (ElevenLabs SFX)', 1.0, false, false),
  A4: snd('A4', 'Notification arrived: warm two-note marimba chime (ElevenLabs SFX)', 1.0, false, false),
  A5: snd('A5', 'Parent vibration: two short gentle pulses + warm double chime (ElevenLabs SFX)', 0.7, false, false),
  A6: snd('A6', 'School alert vibration: one smooth sustained pulse + bell (ElevenLabs SFX)', 1.1, false, false),
  A7: snd('A7', 'Urgent reminder vibration: three ascending pulses + chimes (ElevenLabs SFX)', 1.3, false, false),
  A8: snd('A8', 'World transition ripple: velvety airy swoosh (ElevenLabs SFX)', 1.0, false, false),
  A9: snd('A9', 'Bracelet exploded view: soft magnetic mechanical glide (ElevenLabs SFX)', 1.0, false, false),
  A10: snd('A10', 'Mother’s call «يا آدم!… يا آدم! تعالى يا حبيبي، الأكل جاهز!» (ElevenLabs v3, voice: Hoda Egyptian) — muffled live in call, clear in light', 5.12, false, false),
  A11: snd('A11', 'Signature three dots: delicate kalimba bell ticks (ElevenLabs SFX)', 0.8, false, false),
  A12: snd('A12', 'Music loop: kalimba, nylon guitar, frame drum, a touch of oud (ElevenLabs Music)', 57.5, true, false),
  A13: snd('A13', 'Kitchen room tone loop: simmering pot, spoon, distant street (ElevenLabs SFX)', 10.5, true, false),
  A14: snd('A14', 'Schoolyard loop: children playing, birds, city hum (ElevenLabs SFX)', 10.5, true, false),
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

