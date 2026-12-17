# Asset prompts log

Every prompt used to make an asset, so any asset can be made again.
STYLE line (added to every image prompt):

> Soft premium 3D animated-film look, warm cream and daylight palette, deep navy and teal accents with a small warm-gold touch, soft natural light, gentle shadows, calm and hopeful, Egyptian setting, no text, no letters, no logos.

Tool: Dreamina (dreamina.capcut.com) · model Seedream 5.5 · 16:9 · 1.5K (1920×1080) · 1 image · 6 credits per image.
(ElevenLabs connector had no credits left on 2026-12-11, so images/videos come from Dreamina; sounds from ElevenLabs.)

## C1 — boy character sheet · 2026-12-11 · 6 credits

```
Character sheet of an Egyptian boy, about 8 years old, short curly dark hair, white school shirt and navy trousers, a small navy silicone wristband on his left wrist, front view, side view and back view on a plain cream background. + STYLE
```

Result: full body, three views, plain cream background. Waiting for the owner's approval.

## C2 — mother character sheet · 2026-12-11 · 6 credits

```
Character sheet of an Egyptian mother in her thirties, soft teal hijab, cream long-sleeve top, kind face, front view, side view and back view on a plain cream background. + STYLE
```

Result: three views, but waist-up and on an Egyptian courtyard background instead of plain cream. Owner asked for a redo.

## C2 (v2) — mother character sheet, stricter prompt · 2026-12-11 · Dreamina Unlimited mode (0 credits)

```
Full-body character turnaround sheet of an Egyptian mother in her thirties, soft teal hijab, cream long-sleeve top and long cream skirt, kind face, three full-length views from head to feet: front view, side view and back view, standing side by side, isolated on a seamless flat plain cream studio background, no environment, no scenery, no props. + STYLE
```

C1 approved by the owner (2026-12-11).

## Sounds — ElevenLabs (Bevonta account) · 2026-12-11

Sound Effects v3, duration Auto (the length is in the prompt), prompt influence 30%, 4 variants each — variant #1 is used unless the owner picks another in the ElevenLabs history.

| Code | Prompt | Length |
| --- | --- | --- |
| A1 | soft electronic power-on hum that swells gently, warm, 1 second | 1.0s |
| A2 | soft rounded tap on a rubber button, subtle, 0.2 seconds | 0.5s |
| A3 | gentle airy whoosh rising upward, light, 0.6 seconds | — |
| A4 | warm two-note notification chime, friendly, 0.8 seconds | — |
| A5 | two short soft low buzzes like a smartwatch vibration | 2.0s |
| A6 | one long soft low buzz like a smartwatch vibration, 1 second | — |
| A7 | three soft buzzes getting slightly stronger each time | — |
| A8 | soft continuous air movement, smooth and quiet, 2 seconds | — |
| A9 | soft precise mechanical separation, small parts gliding apart | 3.0s |
| A10 | ElevenLabs v3 speech, voice «Hoda – Expressive and Distinctive» (Egyptian, middle-aged), take 1 of 2: `[strong Egyptian accent] [shouting] يا آدم!… [pause] [warmly] يا آدم، تعالى… الأكل جاهز!` — the child is called by name (آدم, `site.story.child`); recorded clear, muffled live in the call chapter. Source: assets/sfx-src/a10/A10-hoda-adam-take1.mp3 | 5.36s |
| A11 | three tiny soft bell-like ticks in a gentle rhythm, 0.6 seconds | 0.6s |

A12 — ElevenLabs Music v2.5, 1:00, instrumental, 1 variant (900 credits), result titled "Quiet Ascent":

```
calm minimal ambient loop, soft piano and warm pads, hopeful, 60 seconds, seamless loop
```

## Sounds v3 — 2026-12-12 (the owner found the earlier set unsuitable)

The bracelet's own sounds (A1–A9, A11) are no longer files: `src/core/synth.ts` plays them live as
soft kalimba plucks in one key (D major pentatonic); the three vibration patterns sound in exactly
the rhythm the wrist feels (a low hum per beat, a note on top). Files are only the voice, the music
and the two places. ElevenLabs flow `QwlV7InvyhlNq2ATWxlP`, sources in `assets/sfx-src/v3/`.

| Code | Tool / voice | Prompt | Length |
| --- | --- | --- | --- |
| A10 | eleven_v4, voice «Seham – Egyptian Women» (YwQu4f7UeJh7h0uWMnEn); alternates kept: Walaa Sarhan, Laila | `[calling out from the kitchen] آدم!… [pause] يا آدم! [warmly] تعالى، الأكل جاهز.` | 3.84s |
| A12 | eleven_music_v2_5 (checked: no vocals) | Gentle, warm acoustic children's film theme, slow-medium tempo around 84 BPM: a playful kalimba melody over soft fingerpicked nylon guitar, light frame drum and shaker, a subtle oud colour in the background. Tender, hopeful and curious; it rises softly in the middle and settles back so it loops cleanly. Instrumental, quiet and uncluttered, 60 seconds. | 57.5s loop |
| A13 | eleven_text_to_sound_v3 | Calm home kitchen room tone, a pot simmering softly, occasional gentle clink of a spoon, faint street murmur through an open window, seamless loop, 12 seconds | 10.5s loop |
| A14 | eleven_text_to_sound_v3 | Distant schoolyard ambience, children playing and chattering far away, a few birds, light city hum, seamless loop, 12 seconds | 10.5s loop |

Loops are made seamless by cross-fading the tail into the head (ffmpeg `acrossfade`), then loudness-normalised.

## Sounds v4 — 2026-12-17 (Full ElevenLabs SFX + Laila Egyptian voice)

All bracelet UI & haptic sounds (`A1`–`A9`, `A11`) upgraded to real ElevenLabs Sound Effects (`v1/sound-generation`), normalized to balanced loudness; `A10` regenerated with ElevenLabs `eleven_v3` using voice «Laila – Calm and Heartfelt» (`oua9NqBQkGutJTPyaTFT`); `A14` rebalanced to match `A13`; live voice ducking added in `src/core/sound.ts`. Sources in `assets/sfx-src/v4-elevenlabs/`.

| Code | Tool / voice | Prompt / Line | Length |
| --- | --- | --- | --- |
| A1 | ElevenLabs SFX | Soft warm magical power-on chime rising gently like a friendly children's smartwatch waking up, delicate kalimba shimmer | 1.2s |
| A2 | ElevenLabs SFX | Crisp warm wooden marimba UI button tap, short pleasant rounded pop click | 0.5s |
| A3 | ElevenLabs SFX | Gentle airy whoosh sweeping softly upward with a light warm sparkling chime trail | 1.0s |
| A4 | ElevenLabs SFX | Warm friendly two-note wooden marimba and soft glass notification chime | 1.0s |
| A5 | ElevenLabs SFX | Two short soft smartwatch vibration buzzes with a gentle warm double chime beat | 0.7s |
| A6 | ElevenLabs SFX | One smooth sustained soft smartwatch vibration hum with a calm warm bell tone | 1.1s |
| A7 | ElevenLabs SFX | Three short smartwatch vibration buzzes growing gently stronger each beat with clear warm ascending chimes | 1.3s |
| A8 | ElevenLabs SFX | Soft velvety air whoosh transition, smooth gentle swoosh like turning a storybook page in air | 1.0s |
| A9 | ElevenLabs SFX | Soft precise magnetic mechanical glide as small smooth plastic and metal watch parts gently separate | 1.0s |
| A10 | eleven_v3 · Hoda Egyptian (`meAbY2VpJkt1q46qk56T`) | `[strong Egyptian Arabic accent, warm mother calling from the kitchen] يا آدم!... [pause] يا آدم! [warmly] تعالى يا حبيبي، الأكل جاهز!` | 5.12s |
| A11 | ElevenLabs SFX | Three tiny delicate warm bell kalimba ticks in a gentle playful rhythm | 0.8s |
