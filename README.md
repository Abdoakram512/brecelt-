# الإسورة الذكية — موقع العرض

Showcase site for the «الإسورة الذكية» graduation project. Full spec: [`PLAN.md`](./PLAN.md).
Vite + React + TypeScript (strict), Arabic RTL.

```bash
npm install
npm run dev          # http://localhost:5173  ·  /dev = signal test page (dev only)
npm run build        # tsc + vite build
npm run preview
```

On an Android phone on the same Wi-Fi, open the "Network" URL printed by `npm run dev` and go to `/dev` to feel the vibration patterns.

## Where things live

| Path | What |
| --- | --- |
| `src/content/site.ts` | All Arabic copy. `temp()` = plan placeholder, `todo()` = missing (shows `[[TODO]]`), `proposed()` = suggested label awaiting approval |
| `src/content/team.ts` | Students + supervisor (placeholders) |
| `src/content/assets.ts` | Asset code → path, `placeholder: true` until the real file lands |
| `src/core/signal.ts` | `signal('parent' \| 'school' \| 'urgent')` → light pulse + sound + vibration together |
| `src/core/motion.ts` | The only three durations (0.2 / 0.6 / 1.2s) + the shared press spring |
| `src/core/haptics.ts` · `sound.ts` | Vibration patterns · Howler (sound off by default) |

Placeholders get a dashed outline in dev and a console warning in production.

## Assets

`npm run assets:placeholders` writes cream placeholder files (labelled with their code) and silent audio at the exact
paths in `PLAN.md`. To swap in a real file: put it at the same path, remove its line from `scripts/placeholder-files.txt`,
and set `placeholder: false` for that code in `src/content/assets.ts`. No other code changes.

Secrets (`.env*`, Supabase keys) are git-ignored and never committed.
