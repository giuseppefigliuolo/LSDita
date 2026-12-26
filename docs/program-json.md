# Writing a program JSON

Use this when writing or editing a training program for LSDita: a built-in file under `src/data/`, or a JSON the user uploads in Settings → *Carica un programma*.

The JSON is the plan the runner executes. Field types live in `TrainingProgram` (`src/types/index.ts`). `validateProgram` (`src/utils/validateProgram.ts`) is the upload checker: necessary, and incomplete. The rules below are the ones the app, the tests, and the warm-up classifier actually use.

User-facing strings (`name`, `title`, `description`, `notes`, guide text) are Italian. The repo is public: write injuries as generic training notes (`dito in ripresa`).

## Workflow

1. Pick a template by shape, then copy structure rather than inventing fields:
   - climbing, small: `src/data/training-program-travel.json` (47 KB)
   - gym A/B/C, jumpsets, set log: `src/data/training-program-chiurazzi-ottobre.json`
   - calendar + benchmarks + `load`: `src/data/training-program-margherita.json`
   - Lead (`training-program-lead-autumn-2026.json`, 342 KB) only when the new plan needs that calendar, tests, or fall ladder
2. Keep `id` stable once anyone has trained on it: history, set log, and start dates key off it.
3. Write the file with Python `json.dumps(indent=2, ensure_ascii=False)` and a trailing newline.
4. Run the checklist at the bottom. A built-in is done when it is registered and `npm test` passes. A custom upload is done when Settings accepts it and the checklist holds.

## What the validator checks

`validateProgram` requires a non-empty `id`, `name`, `description`; `durationWeeks` equal to `weeks.length`; each week’s `weekNumber`, `theme`, `description`, `volumeMultiplier`, `days`; each day’s `dayOfWeek`, `title`, `icon`, `description`, `type`, `exercises`; each exercise’s `id`, `name`, `description`, `illustration`, `equipment`, `type`, and the five numbers `sets`, `repsPerSet`, `hangTime`, `restBetweenReps`, `restBetweenSets`.

Enums it accepts:

- `equipment`: `hangboard` `wooden_balls` `pull_up_bar` `dumbbells` `fitness_band` `yoga_mat` `bodyweight` `barbell` `machine` `cable` `smith_machine` `ez_bar`
- exercise `type`: `timed_hang` `timed_hold` `repeaters` `reps` `timed_stretch`
- day `type`: `finger_strength` `pull_strength` `power_endurance` `general_strength` `mobility` `rest` `climbing_gym` `lead` `boulder` `antagonists` `test` `weights`
- `grip`: `half_crimp` `open_hand` `full_crimp` `three_finger_drag` `pinch` `sloper` `mixed`
- `side`: `left` `right` `alternate_sets` `alternate_reps` · `limb`: `hand` `foot`
- `kgStep`: `> 0` and `≤ 50`
- `dropset` **or** `restPause`, never both
- `alternative` is one exercise, with no nested alternative
- `approachSets`: `3` · day `optional` boolean
- `openEnded` and `steady` boolean, `issuedDate` `YYYY-MM-DD`

It does **not** check unique ids, unique `dayOfWeek`, `weekNumber` sequence, `startDate`, `warmup`, `benchmarks`, `load.test`, illustrations, jumpset pairs, `track` stability, or muscle-group names. Those are below.

## Program

```json
{
  "id": "travel",
  "name": "LSDita - Trasferta 2 Settimane",
  "description": "…",
  "durationWeeks": 2,
  "weeks": []
}
```

Optional:

| Field | Use |
|---|---|
| `startDate` | Monday of week 1, `YYYY-MM-DD`. Fixes the calendar and overrides the user’s start date. Week ranges treat it as Monday (`getWeekDateRange`). |
| `openEnded` | After the last week, the app repeats that week as 7, 8, … until the next card. Coach cards use this. |
| `steady` | With `openEnded`: the last week just repeats, with no progression to finish (a run-in week, then the card). No “Progressione completata!”, no “Oltre la scheda”. |
| `issuedDate` | Day the coach wrote the card. The program cannot start before it. |
| `warmup` | Protocol on the warm-up page. `summary` is the Dashboard hint (`15–25'`). `rampPercents` (e.g. `[50, 70, 85]`) builds the finger ramp from the day’s loaded hangs. |
| `benchmarks` | Test page. `bodyweightKg`, `phases[]` (`id`, `label`, `dates`, `weekNumber`), `tests[]` (`id`, `label`, `howTo`, optional `unit`). |
| `next` | End-of-program “Bilancio”: one string per point. |

`weekNumber` runs `1 … durationWeeks`. A coach’s “week 0” is still `weekNumber: 1` with a theme like `Settimana 0 · Test`. A deload week’s `theme` contains `Scarico`: the stall card (*Consigli sui carichi* in Settings, on by default) stays off that week.

## Day

`dayOfWeek` is the session key in routes and history (`#/workout/1/casa-a`). Unique inside the week. Calendar days use `monday` … `sunday`. Anytime sessions use a slug (`casa-a`, `a`) plus `"anytime": true` and a short `label` (`Casa A`, `A`).

`"optional": true` is an extra session: the week is complete without it, and Home never calls it missed.

`"daily": true` means done today, not done this week (Lead’s finger check).

`icon` is a required non-empty string. Copy one already used: `hand` `muscle` `fire` `lotus` `barbell` `hangboard` `rope` `climbing` `boulder` `dumbbell` `lightning`.

`exercises` may be empty when the session is a `guide` (test day, climbing day). Put `durationLabel` (`60–80'`) only on a day that has a `guide`: every other day’s time is computed from the exercises. `recordsTests: true` links the day to the Test page. `warmupNote` links it to the program warm-up. `exercisesNote` is a short hint under the list.

`guide[]` sections: `title`, optional `duration`, `body`, `items`, `afterExercises`. `"fallLadder": true` on a section shows the fall-practice card (needs the `fall_ladder` test in `benchmarks`).

## Exercise

Every exercise carries the five numbers, even a hang (`repsPerSet: 1`, `restBetweenReps: 0`) or a lift (`hangTime: 3`, `restBetweenReps: 0`). `id` is unique in the whole program: exercise notes key off it.

| `type` | Timer uses |
|---|---|
| `timed_hang` / `timed_hold` | `hangTime` seconds, `sets` times |
| `repeaters` | `repsPerSet` hangs of `hangTime`, rest `restBetweenReps` |
| `reps` | `sets` × `repsPerSet` (or `repsTarget`) |
| `timed_stretch` | `hangTime` hold |

`repsTarget` is the coach’s wording when it is not one number: `"8–10"` or `"8 · 8 · 6"`. `repsPerSet` stays the number to aim for (the top of a range, or the first of a list).

`weight` is free text (`corpo libero`, `+10 kg zavorra`, `24 kg per manubrio`). `load: { "test": "cr_half_crimp", "percent": 85 }` fills kilos from the latest result of that benchmark id. Leave `resolvedLoad` out: the app writes it at runtime.

`canFinishEarly` lets a ramp-up test end after any set. `side` / `limb` drive the left/right marker.

### Set log (`track`)

Put `track` on a `reps` lift whose kilos you want logged. Same key in every week = one history. Climbing built-ins use `${programId}-…` (`lead_autumn_2026-alzate-laterali-con-manubri`). The gym card uses `gc-panca`. `targetKg` is the planned start load; omit it when the athlete picks kilos (“Con che peso parti?”). `kgStep` is the −/+ tap (dumbbells often `2`, pull-up ballast `1` or `2.5`). Default `2.5`.

Hangs, mobility, bands, and stretches stay without `track`.

### Warm-up and muscle group

Lift warm-up and “already warm” use `name` + `illustration` (`src/utils/liftWarmup.ts`). Give every logged lift a name the classifier recognises:

- shoulders: `alzate` as its own word, `raise`, `delt`, `face pull`
- chest: `piegament`, `panca`, `spinte`, `press`, `croci`
- back: `trazioni`, `lat machine`, `rematore`, `pulley`, `pullover`
- legs / arms / core / wrists: `squat`, `stacco`, `curl`, `push down`, `plank`, `polso`, …

`Piegamenti con piedi rialzati` is chest. `Alzate laterali` is shoulders. A logged lift whose name matches nothing fails `liftWarmup.test.ts` on a built-in.

Warm-up ramps need kilos: `targetKg`, or last time’s log, or the start-kg card. Bodyweight, hangboard, balls, band, and mat never ramp.

`approachSets: 3` gives a lift three warm-up sets because the card says so, even with its muscles already warm.

### Jumpset, alternative, extras

Two **neighbours** share a `jumpset` key (`"a1"`). The app inserts 1′ between them and the set rest after the pair. Leave jumpset rests out of `exercisesNote` and `description` (`Dopo ogni serie segna kg e ripetizioni.` is enough). Pair `sets` so the runner can alternate.

`alternative` is the “oppure” exercise, same shape, no further alternative.

`dropset`: `{ "drops": 2, "percent": 20 }` or `{ "drops": 1, "kg": 10 }`. `restPause`: `{ "miniSets": 3, "restSeconds": 15 }`.

### Illustrations

Unknown names draw `default`. Use a key from `ExerciseIllustration.tsx` / `gymIllustrations.tsx`:

Climbing: `max-hang` `max-hang-open` `dead-hang-balls` `leg-raises` `weighted-pullup` `lockoff` `hammer-curl` `scapular-pull` `hollow-body` `repeaters` `repeaters-balls` `negative-pullup` `band-shoulder` `forearm-stretch` `pigeon-pose` `frog-stretch` `shoulder-dislocates` `thoracic-rotation` `cat-cow` `hamstring-stretch` `default`

Gym: `db-shoulder-press` `rear-delt-fly` `lateral-raise` `overhead-cable-curl` `triceps-pushdown` `smith-reverse-lunge` `bench-press` `db-bench-press` `lat-pulldown` `db-pullover` `cable-lateral-raise` `romanian-deadlift` `hyperextension` `rope-cable-curl` `single-arm-pushdown` `smith-incline-press` `seated-cable-row` `wall-lateral-raise` `smith-bulgarian-squat` `smith-high-incline-press` `db-incline-press` `db-fly` `pec-deck-fly` `chest-press-machine` `smith-shoulder-press` `cable-rear-delt` `rear-delt-machine` `cable-upright-row` `cable-front-raise` `weighted-crunch` `plank` `tbar-row` `straight-arm-pulldown` `db-romanian-deadlift` `seated-leg-curl` `lying-leg-curl` `incline-db-curl` `ez-bar-curl` `french-press` `overhead-triceps-extension` `barbell-squat` `leg-press` `hack-squat` `leg-extension` `treadmill`

The illustration string is also read by the muscle-group classifier (`lateral-raise`, `bench-press`, …).

## Tiny valid program

```json
{
  "id": "esempio",
  "name": "Esempio 1 settimana",
  "description": "Una sospensione e un curl, per vedere i campi obbligatori.",
  "durationWeeks": 1,
  "weeks": [
    {
      "weekNumber": 1,
      "theme": "Base",
      "description": "Una sessione corta.",
      "volumeMultiplier": 1,
      "days": [
        {
          "dayOfWeek": "monday",
          "type": "finger_strength",
          "title": "Dita e curl",
          "icon": "hand",
          "description": "Trave, poi curl con log dei chili.",
          "exercises": [
            {
              "id": "ex-max-hang",
              "name": "Max hang 20 mm",
              "description": "Sospensione a due mani, spalle attive.",
              "equipment": "hangboard",
              "type": "timed_hang",
              "grip": "half_crimp",
              "illustration": "max-hang",
              "sets": 5,
              "repsPerSet": 1,
              "hangTime": 10,
              "restBetweenReps": 0,
              "restBetweenSets": 180,
              "weight": "corpo libero"
            },
            {
              "id": "ex-hammer-curl",
              "name": "Hammer curl con manubri",
              "description": "Gomiti fermi, sali senza slancio.",
              "equipment": "dumbbells",
              "type": "reps",
              "illustration": "hammer-curl",
              "sets": 3,
              "repsPerSet": 10,
              "hangTime": 3,
              "restBetweenReps": 0,
              "restBetweenSets": 90,
              "track": "esempio-hammer-curl",
              "kgStep": 2,
              "repsTarget": "8–10"
            }
          ]
        }
      ]
    }
  ]
}
```

## Register a built-in

A custom upload needs only a valid JSON. A program shipped in the app also needs:

1. File `src/data/training-program-<slug>.json` whose `"id"` equals the new `ProgramId`
2. `ProgramId` in `src/types/index.ts`
3. Loader in `src/utils/programLoader.ts` (only this file may import program JSONs)
4. Row in `programOptions` (`src/utils/getProgram.ts`)
5. Gym card: add the id to `PT_PROGRAMS` in `src/store/useSettingsStore.ts`. Written for one person: also to `PERSONAL_PROGRAMS` (only the accounts it is assigned to see it), with a name and logo in `src/components/pt/brand.ts`. The file still ships in the public bundle and repo: no personal data in it
6. Tests that list every program: `validateProgram.test.ts`, `dayStatus.test.ts`, `sessionDuration.test.ts`, `liftWarmup.test.ts`, `climbingSetLog.test.ts` (climbing), or a dedicated file like `chiurazziProgram.test.ts` (gym)
7. README Programs table

`programLoader.test.ts` checks that loader ids, options, and JSON `id`s stay aligned.

## Checklist

- [ ] `durationWeeks === weeks.length`, `weekNumber` 1…N
- [ ] `dayOfWeek` unique in each week; exercise `id` unique in the program
- [ ] every exercise has the five numbers; logged lifts are `type: "reps"` with a stable `track` and `kgStep > 0`
- [ ] jumpset keys sit on exactly two neighbours; notes leave the 1′ / set-rest wording to the app
- [ ] every `load.test` is a `benchmarks.tests[].id`
- [ ] `durationLabel` only on days with a `guide`
- [ ] illustrations are known keys; logged-lift names match a muscle group
- [ ] `validateProgram` accepts the file (Settings upload, or the unit test once registered)
- [ ] built-in: registration list above, then `npm test`
