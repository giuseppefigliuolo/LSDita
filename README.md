<div align="center">

# 🧗 LSDita

### *Climbing Training PWA — Psychedelic Yosemite Edition*

[![Deploy](https://github.com/giuseppefigliuolo/LSDita/actions/workflows/deploy.yml/badge.svg)](https://github.com/giuseppefigliuolo/LSDita/actions/workflows/deploy.yml)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white&labelColor=20232A)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-5A2D82?logo=pwa&logoColor=white)

A mobile-first Progressive Web App for structured climbing training —
timer-based workouts, multi-week programs with benchmark-driven loads, a climbing logbook, voice cues, and confetti.

**[Live App →](https://giuseppefigliuolo.github.io/LSDita/)**

</div>

---

## What it does

| Feature | Details |
|---|---|
| **Timer Workouts** | Countdown-driven sessions: hangs, repeaters, reps, stretches, per-side exercises; resume an interrupted run; the end screen adds up the time actually hung ("Appeso"), and Home shows this week's total (Monday–Sunday, finished sessions); each exercise's preview shows "L'ultima volta" (load, sets done, feeling, how long ago) from the sessions that recorded it |
| **Programs** | Built-in plans (see below) plus your own, uploaded as JSON and validated before use |
| **PT mode** | Settings → *Modalità*: the app becomes "Giovanni Chiurazzi PT", a gym app with the coach's programs, no logbook or climbing tests. Home shows the next card (A, B, C…) big with its exercises, and the week as one row, then "Scheda finita!" once the last week is done; a card by weekday (`utils/ptWeek.ts`) offers today's session, else the next one, else one missed, and an `optional` session never holds the week back; a week picked in Settings moves the start date, so the weeks keep advancing from it; a personal card (`PERSONAL_PROGRAMS`) brings its own name and logo (`components/pt/brand.ts`) and shows only to the accounts it is assigned to; off restores the climbing app. Every program keeps its own start date |
| **Set log** | Exercises with a `track` ask for kg × reps after each set (pre-filled with the planned load); "Volta scorsa" in the preview, history in the exercise sheet, *Carichi* in Progress, where a lift opens its every session to correct a set or take it out (a typo stops being a record). A target like "8 · 8 · 6" gives each set its own reps. The kilos' −/+ step is picked by tapping it (0.5 · 1 · 1.25 · 2.5 · 5, remembered per lift) and the buttons repeat when held. Before a lift's first set come its warm-up sets, worked out on that set's kilos by kind of lift (`utils/liftWarmup.ts`: 3 on the big barbell lifts, 2 on the other multi-joint ones, 1 on one-joint lifts, bodyweight then half the ballast on weighted pull-ups), each with a short rest; not logged, skipped once with "Salta riscaldamento" or for good from the preview's switch (remembered per lift). A lift in kilos with none on the card and no history asks "Con che peso parti?" in the preview: the kilos picked start the warm-up and the first set. A lift stuck at the same kilos for 3 sessions with the reps not going up (`detectStall`) gets "Fermo da 3 volte" in the preview, with 10 % less to climb back from or a set more; not in a deload week ("Scarico"), nor while the card moves the load. Last time's sets all at the top of the rep range (`readyToGoUp`) get "Pronto a salire" with one step more to try. Both are hints, they never change the kilos, on by default and turned off with *Consigli sui carichi* in Settings (`loadAdvice`) |
| **Records & body (PT mode)** | A logged set that beats the lift's best estimated max (Epley) or the most kilos at those reps gets "Nuovo record!" (voice, confetti), listed in *Carichi*, from the lift's 4th training day (days, not weeks: a try-out session long ago is still one day); *Corpo* in Progress: weight, five circumferences with sparklines, optional progress photo (shrunk, kept in IndexedDB) |
| **Week report (PT mode)** | "Condividi settimana" (Progress, and at the end of the week's last session) draws a poster PNG of the card's week (the one "Settimana N" and "Settimana completata!" mean, from the start date, not Monday–Sunday): its sessions done once each, each lift's best set vs the week before (or the last time, after a week off), records, bodyweight change; shared with the system share sheet, else downloaded |
| **Plates & extras (PT mode)** | "Dischi" on barbell lifts: plates per side for the kilos in the log (bar and plates set in Settings). `dropset` / `restPause` on an exercise: after the (last) set, a short timer then a log for each drop or mini-set |
| **Jumpsets** | Two neighbouring exercises with the same `jumpset` key alternate set by set: a minute's rest from the first to the second (skippable), then the set rest after the pair; the day page and the preview say those rests from the exercises (`jumpsetRestText`), never from a hand-written note; an `alternative` ("oppure") is picked in the preview |
| **Session duration** | Worked out from the exercises as the runner leads them (`utils/sessionDuration.ts`: sets, rests, a jumpset's minute, the warm-ups of lifts with kilos on the card, the rest before each exercise, a moment to set up and to log), "~55′", with each lift's warm-up from the kilos of last time, as turned off or changed by hand (`useLiftsAsDone`); the day page adds how long the last full timed run of the session took (`lastFullRun`); a day's `durationLabel` is only for a session with a guide, whose time isn't all in its exercises |
| **Benchmark loads** | Test results (e.g. Critical Force) turn `load: { test, percent }` into "60 kg tot · togli 8 kg" for the day |
| **Warm-up & Tests** | Program warm-up with a finger ramp computed from the day's loads; a page to record each test phase, typed or, for load tests (kg), guided: set the load, 3″ "Preparati", the hang with voice, then "Tenuto?" (Sì saves the load, No offers less) |
| **Session editing** | Change any session's exercises, sets and times; saved as an override you can revert |
| **Free Timer** | Standalone repeaters timer (reps × work / rest) |
| **Logbook** | Routes and boulders with grade, style, ascent type, attempts, rating; a **grade pyramid** per kind (crag routes, boulders, gym), counting every send or only a vista and flash: 1 at the goal (the grade after the best send, or one picked with ‹ ›, remembered), 2 one grade below, 4 two below, 8 three below, a square per send coloured by how it went and an empty one per send still missing, what's missing in one line, and a poster PNG to share |
| **Scala del volo** | The program's fall-fear ladder (7 levels, from the clip at the waist to a real fall on a limit move). A guide section with `fallLadder: true` ("Voli" in the lead session) gets a card under it: the level to fall from and why, by the program's rules (2 falls per level; up after two sessions in a row with anxiety ≤3; one level down after a fall over 7), and "Segna i voli": day, level, falls, highest anxiety 0–10. With no session yet it starts from the `fall_ladder` test; on a test week the session can also fill that test ("3 · ansia 5"). Progress lists every session (tap to correct or delete) with the next level and the rungs done |
| **Progress** | Stats and streak; a training calendar (Monday-first month grid, swipe or arrows between months) with every session coloured by day type, interrupted ones hatched, climbing days with the day's hardest send, and a day sheet with sessions (duration, exercises, feeling, note) and climbs; history by plan week (theme, planned vs finished sessions; latest two weeks open, the rest behind "Mostra tutto") with feeling ratings (1–5); totals count finished sessions only |
| **Voice & Haptics** | Italian Web Speech cues, beeps, vibration; screen kept awake during workouts |
| **Offline Ready** | Installable PWA with service worker — train without a signal. Each built-in program is its own chunk: the app loads only the one in use, the service worker precaches them all |
| **Backup** | One JSON with everything: workouts, notes, tests, logbook, edited sessions, custom program, set log (kg × reps, drops and mini-sets), body measurements (and the progress photos that fit in about 3 MB), the falls of the scala del volo, the pyramid goals picked by hand, the lifts with their warm-up off, a start date per program, settings (program, week, countdown, audio, vibration, volume, PT mode, bar and plates, the kilo step of each lift). An older backup restores without touching the current settings or the set log |

---

## Stack

```
React 19 + TypeScript 5.9   →  UI & logic
Vite 8 + vite-plugin-pwa    →  build & service worker
Tailwind CSS 4              →  styling with custom design tokens
Framer Motion 12            →  animations
Zustand 5                   →  state management (persisted to localStorage)
React Router 7              →  navigation
Web Speech API              →  Italian voice cues
Screen Wake Lock API        →  display management
Vitest                      →  unit tests
Canvas confetti (in-house)  →  celebration 🎉
```

---

## Design

The app uses a **"Psychedelic Yosemite"** aesthetic — vintage 70s poster energy with organic shapes, hand-drawn borders, and a warm palette inspired by Yosemite granite and California sunsets.

One palette, the **Poster palette**, defined once in the `@theme` block of `src/index.css`. Use the Tailwind utilities (`bg-paper`, `border-plum`, `text-brown`…) in class names, and `COLOR` from `src/styles/tokens.ts` (CSS variables) where a colour must be a string. A unit test fails if a hex colour appears in `src/**/*.ts(x)`.

| Token | Value | Use |
|---|---|---|
| `plum` | `#3B1746` | Ink — main text, borders, hard shadows |
| `brown` | `#7A5A3A` | Secondary text on cream/paper |
| `plum-muted` | `#6B4A5E` | Tertiary text, inactive icons |
| `cream` | `#F4E7C5` | Page background, sheets |
| `paper` | `#FDF5E4` | Cards, elevated surfaces, light text on dark fills |
| `poster-red` | `#E2572B` | Main actions, work phase |
| `mustard` | `#E9B425` | Gold highlights, active nav, stars |
| `pastel-*` | peach · mint · sage · butter · lavender · coral | Exercise colours, tiles, soft fills |
| `teal` · `violet` · `green` · `danger` | `#17A8A8` · `#7B3A9E` · `#5A9A1E` · `#AF2B28` | Meaning (steps, ascents, grades, errors) |
| `*-ink` | derived with `color-mix` | Small text in an accent colour (≥4.5:1 on cream and the pastel fills) |

Gold numbers, grade chips and small labels on poster-red keep their colour and get `posterOutline()` (from `tokens.ts`): a hard plum outline with an offset drop, like the LSDITA logo.

Fonts: **Righteous** (display) · **Nunito** (body) · **Space Mono** (timer)

---

## Get started

```bash
npm install
npm run dev
```

```bash
npm run build     # production build
npm run typecheck # type-check without emitting
npm run lint      # ESLint
npm test          # unit tests (Vitest), once
npm run test:watch
```

Tests live next to the code (`src/**/*.test.ts`) and cover the pure logic: dates, streak, benchmark loads, program validation (including every bundled program), backup/restore. They run in the `Europe/Rome` timezone so date bugs around local midnight show up.

Browser tests (Playwright, `e2e/*.spec.ts`) run against the production build in the system Chrome: `npm run test:e2e`, or `npx playwright test` after a build. The run is silent: Chrome starts with `--mute-audio` (Web Audio beeps), and `e2e/fixtures.ts` replaces `speechSynthesis.speak`/`cancel` with no-ops, because on macOS speech goes through the system engine that `--mute-audio` doesn't reach. What would have been said is kept in `window.__spokenTexts`. Specs import `test`/`expect` from `./fixtures`, not `@playwright/test`; any other script that drives the app in a browser (screenshots etc.) should add the same init script. The fixtures also store, before the app starts, the last version seen (so "Novità" doesn't cover the screen) and every built-in lift with its warm-up off (so a set starts on the set): a spec that needs the app's own storage sets `seenVersion` / `liftWarmupOff` to null, as `e2e/whats-new.spec.ts` and `e2e/lift-warmup.spec.ts` do. To hunt timing flakes locally, `E2E_CPU_THROTTLE=4 npx playwright test …` runs every page on a CPU four times slower, close to a busy CI runner. The iPhone's safe areas (status bar, home indicator) don't exist on desktop, so `e2e/ios-safe-area.spec.ts` fakes them through DevTools (`Emulation.setSafeAreaInsetsOverride`) and checks the Home header, the bottom nav and the page headers on an iPhone before iOS 26.1 (page under a see-through status bar), on iOS 26.1+ (iOS paints the bar and reports 0 on top, WebKit bug 301994) and on Android.

Every commit runs lint, tests and build (Husky pre-commit); CI runs the same before deploying.

---

## Project layout

```
src/
  data/          training programs (JSON, loaded on demand by utils/programLoader.ts), changelog.ts (the "Novità" notes)
  pages/         one component per route
  components/    UI; feature folders: settings/, workout-day/, edit-day/, timer/
  store/         Zustand stores, persisted to localStorage
  utils/         pure logic (dates, loads, validation, backup) + tests
  hooks/         audio, speech, timer, wake lock, element size
docs/
  program-json.md  how to write a valid program JSON
```

---

## Deploy

Push to `main` triggers automatic deploy to GitHub Pages via GitHub Actions.

The app is served at `/LSDita/` — configured in `vite.config.ts`.

### New version: add its "Novità"

Every version bump (`npm version x.y.z --no-git-tag-version`) adds an entry at the top of `src/data/changelog.ts`: a title and 1–4 short points in Italian, written for a climber (what you see or can do now, no technical words). A unit test fails when `package.json`'s version has no entry.

After an update the app shows the entries between the last version the user saw (`LSDita-seen-version` in localStorage) and the new one, in the "Novità" sheet, on the first screen outside a session (same rule as the update itself, `src/utils/updateGate.ts`). A first install shows nothing. Impostazioni → Versione opens the whole list. The build also publishes `changelog.json` (not precached by the service worker), so the "Nuova versione pronta" banner of the version still running can show the new one's title.

---

## Install as native app

**Android (Chrome)**
1. Open the app URL in Chrome
2. Tap the three dots → *Add to Home Screen*
3. Done — it launches like a native app

**iOS (Safari)**
1. Open the app URL in Safari
2. Tap the Share button → *Add to Home Screen*

---

## Programs

| Program | Length | Notes |
|---|---|---|
| **Lead Ott–Dic 2026** (default) | 11 weeks | Fixed calendar from 5 Oct 2026: tests, fall practice, route endurance, CR-based finger strength, warm-up protocol |
| **Blocco Lead Endurance** | 4 weeks | Home hangboard plan: hangboard, pull-up bar, wooden balls, band, dumbbells |
| **Trasferta** | 2 weeks | Travel kit only: Metolius Simulator 3D + 8 kg dumbbell |
| **Ipertrofia** | 2 weeks | Full body without finger load (A2 pulley recovery) |
| **Girl Workout** | 6 weeks | Full body + climbing + athletics (bar, rings, backpack) |
| **Margherita** | 4 weeks | Strength and boulder, endurance, technique + crag at the weekend |
| **Scheda Ottobre · Giovanni Chiurazzi PT** (PT mode only) | 6 weeks | Gym A/B/C whenever you want, jumpsets, double progression; each week is one step of the coach's progression |
| **Ipertrofia · Priorità petto** (PT mode, personal card: only the accounts it is assigned to see it) | 1 run-in week, then the same week | Gym by weekday, 4 sessions + an optional one, top set and back-off, rest-pause and drop sets from week 2 |

A custom program is any JSON matching `TrainingProgram` in `src/types/index.ts`; Settings → *Carica un programma* checks it field by field and points at the first error. How to write one (fields, invariants the validator misses, built-in registration): [`docs/program-json.md`](docs/program-json.md).

---

<div align="center">

*Built for climbers, by a climber.*
*Send hard.*

</div>
