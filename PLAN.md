# Calisthenics Tracker: Implementation Plan

> "Calisthenics Tracker" is a working title. Plan written 2026-12-24.

## 1. Goal

A personal iPhone and Android app to follow structured calisthenics programs, log every set,
track body weight, and see progress by **day, week and month**. It works fully offline, with no
account and no server.

### Decisions you made

| Topic | Decision |
|---|---|
| Platforms | iPhone and Android from one codebase |
| Framework | Expo (React Native) with TypeScript. Chosen over Flutter because Flutter's package registry (pub.dev) can't be reached from the development machine |
| Data | Stored on the device, with export/import through a backup file |
| Workout model | Structured multi-week programs |
| Program source | Your own program builder, plus original starter programs to copy and edit |
| Progression | The app suggests next targets and you confirm them |
| First-version features | Skill progressions, timed holds and added weight, rest timer, personal records and streaks |
| Body data | Weight only, with a kg/lb toggle and a goal weight |
| Testing on a phone | TestFlight, built from GitHub Codespaces. Expo Go is blocked by the company firewall on your only computer |

### Defaults I chose (tell me if you want any changed)

| Topic | Default | Why |
|---|---|---|
| Quick workouts | Also allow a one-off session outside any program | Otherwise nothing could be logged with no active program, or on a spontaneous extra day |
| Schedule | A missed day doesn't shift or fail the program; "next workout" waits for you | Keeps one missed day from derailing a multi-week plan |
| Streaks | Counted in **weeks that meet a weekly goal** (default 3 workouts), not consecutive days | Rest days are part of training, so a daily streak would reward skipping them |
| Weight entries | One per calendar day; a second entry that day replaces the first | Keeps daily charts simple |
| Week start | Monday, changeable in settings | |
| Assisted sets | Logged and charted, but never count towards personal records | A band-assisted set isn't comparable with an unassisted one |
| Volume | Reps, hold time and sets are reported separately. Load volume (reps × added kg) covers weighted sets only | "Bodyweight volume" would need assumptions that make the number misleading |
| Language/theme | English only; light and dark themes following the system | |

### Out of scope for the first version

Cloud sync and accounts, body measurements and photos, Apple Health / Health Connect, exercise
videos, social features, app-store publishing, AI coaching. The schema shouldn't block any of
these, but nothing gets built for them now.

---

## 2. Tech stack

These versions are installed in the project. The iOS JavaScript bundle builds with them and the web
preview runs. They haven't yet run in Expo Go on a phone (see §13, M0).

| Concern | Choice | Version |
|---|---|---|
| Runtime | Expo SDK 58 | `expo` 58.1.4 |
| UI | React Native, React | 0.88.2, 19.3.0 |
| Navigation | Expo Router | ~58.1.1 |
| Database | `expo-sqlite` | ~58.0.19 |
| ORM and migrations | `drizzle-orm`, `drizzle-kit` | 0.45.4, 0.31.11 |
| UI state (timer, active workout) | `zustand` | 5.1.0 |
| Backup validation | `zod` | 4.6.7 |
| Dates | `date-fns` | 4.4.0 |
| Charts | Own components on `react-native-svg` + `d3-scale` / `d3-shape` | 15.16.0, 4.0.3 / 3.2.1 |
| Gestures, animation | `react-native-gesture-handler`, `react-native-reanimated`, `react-native-worklets` | ~3.3.0, 4.7.1, 0.13.3 |
| Timer and notifications | `expo-notifications`, `expo-haptics`, `expo-keep-awake` | ~58.1.12, ~58.0.8, ~58.0.4 |
| Backup files | `expo-file-system`, `expo-sharing`, `expo-document-picker` | ~58.0.18, ~58.0.24, ~58.0.5 |
| Locale | `expo-localization` | ~58.0.5 |
| Tests | `jest-expo`, `@testing-library/react-native`, `sql.js` (SQLite in Node) | 58.0.16, 14.1.1, 1.17.0 |

**Why these:**
- **SDK 58:** this is what your Expo Go supports. SDK 59's packages aren't fully on the mirror yet.
- **Drizzle:** typed queries, generated SQL migrations, and live queries so screens refresh
  themselves after a write. A server-state library isn't needed.
- **Own chart components:** the app needs three simple chart types plus touch scrubbing and
  calendar cells. Thin SVG components give full control and avoid a heavier graphics dependency.

**Version notes:**
- Expo 58.1.4 asks for `jest-expo ~58.0.17`, but the mirror only has 58.0.16. The tests pass on it,
  and `expo install --check` reports this one mismatch.
- TypeScript is 6.0.3, the version the SDK 58 template pins.
- `expo-crypto` ~58.0.9, `expo-system-ui` ~58.0.7 and `@expo/vector-icons` ^15.0.2 are also installed.

---

## 3. Environment and constraints

What was checked on this machine on 2026-12-24:

| Item | Status |
|---|---|
| Node 22.24, npm registry, `expo` CLI | Working |
| Drizzle + sql.js query in Node | Working, so database logic can be tested here |
| Java, Gradle, Android SDK (platform 35, build-tools 35) | Installed |
| Maven Central and Google Maven | Reachable |
| Android NDK, CMake | **Missing**; native modules normally need them |
| `services.gradle.org` | **Blocked** (HTTP 421); a cached Gradle may be enough |
| Android emulator, connected phone | **None** |
| `github.com` | **Unreachable**, so code can't be pushed from here |
| `api.expo.dev` (needed for EAS cloud builds) | **Unreachable** |
| macOS / Xcode | **Not available** here |

Also checked: this machine has only a private network address, and the tunnel service and Expo's
servers are unreachable from it. **So your phone can't connect to a dev server running here.**

**What this means:**
- **On this machine:** writing all code, unit and integration tests, type checks, and possibly a
  web preview for screens and charts.
- **On a computer of yours on the same Wi-Fi as your phone:** running the dev server for Expo Go,
  and later the EAS cloud builds. **Expo Go can't work from the phone alone**, because it loads the
  app from a dev server. This needs Node and the project code (through git or a download).
- **On your phone:** confirming native features such as notifications, haptics and on-device SQLite.

### Getting it onto your phone

Your only computer is a work laptop, and its company firewall blocks the Expo dev server. **So
TestFlight is both the test route and the real install, and the laptop only needs a browser.** The
steps are in `docs/TESTFLIGHT.md`.

- Builds start from **GitHub Codespaces** (a terminal in the browser, on GitHub's servers) and run on
  EAS. A fully automated GitHub Actions build won't work for the first build: `eas-cli` refuses to
  create a distribution certificate non-interactively, and Codespaces allows the interactive login.
- Changes arrive in **batches through a new build**, not by instant reload, so milestones should
  group phone checks together. The web preview here covers layout checks in between.
- TestFlight builds expire after 90 days, so upload a new one before then.
- Expo's free plan limits builds per month, and Codespaces limits free hours per month.

---

## 4. Architecture

Three layers, with dependencies pointing downward only:

```
src/app/ and src/features/ Screens and components (React Native)
        ↓
src/db/repositories/       All reads and writes (Drizzle)
        ↓
src/domain/                Pure TypeScript: no React, no database, no clock
```

The rules for progression, personal records, streaks and period totals all live in `src/domain`.
They take plain data plus an explicit `today`, so they're fast and deterministic to test.

```
calisthenics-tracker/
├── src/
│   ├── app/                  # Expo Router routes
│   │   ├── (tabs)/           # today, progress, programs, skills, weight
│   │   ├── workout/[sessionId].tsx, workout/summary/[sessionId].tsx
│   │   ├── programs/[id].tsx, programs/[id]/edit.tsx, programs/[id]/enroll.tsx
│   │   ├── exercises/index.tsx, exercises/[id].tsx
│   │   ├── skills/[id].tsx
│   │   └── settings.tsx
│   ├── domain/               # periods, progression, records, streaks, trends, units
│   ├── db/                   # schema.ts, client.ts, seed/, repositories/
│   ├── features/             # workout, progress, programs, skills, weight, backup, settings
│   ├── charts/               # LineChart, ColumnChart, CalendarHeatmap, RankedBars, StatTile
│   ├── theme/                # tokens for both themes
│   └── content/              # exercises, progressions, starter programs as data
├── drizzle/                  # generated migrations
├── tests/                    # integration tests and fixtures
└── PLAN.md
```

---

## 5. Data model

SQLite through Drizzle.

**Conventions**
- **IDs** are text. Seeded rows use stable slugs (`ex.push-up`); user rows use UUIDs from `expo-crypto`.
- **Timestamps** are UTC ISO strings.
- **`local_date`** is a `YYYY-MM-DD` string fixed when a record is created, so travel or daylight
  saving never moves a workout to another day. A session belongs to the date it **started**.
- **Weight and load are always stored in kg**, at full precision. The unit setting affects only
  display and input (1 lb = 0.45359237 kg).
- **Foreign keys** are on. Exercises with history are archived rather than deleted.

### Exercises and skills

**`exercises`**: `id`, `name`, `pattern` (push, pull, legs, core, skill, mobility),
`tracking_type` (reps, hold), `supports_load` (bool), `instructions` (nullable), `is_custom`,
`archived_at`

**`progressions`** (a skill ladder): `id`, `name`, `description`, `is_custom`

**`progression_levels`**: `id`, `progression_id`, `position`, `exercise_id`, `entry_min`,
`entry_max` (starting target range), `unlock_sets`, `unlock_value` (sets × reps or seconds needed
to move up). Unique on (`progression_id`, `position`).

**`progression_state`**: `progression_id` (PK), `current_level_id`, `started_at`

**`progression_events`**: `id`, `progression_id`, `from_level_id`, `to_level_id`, `reason`
(suggestion, manual), `local_date`. Powers the skill timeline.

### Programs

**`programs`**: `id`, `name`, `description`, `source` (starter, custom), `weeks_count`,
`created_at`, `archived_at`. Starter programs are read-only; "Copy and edit" makes a custom copy.

**`program_weeks`**: `id`, `program_id`, `week_number`, `is_deload`

**`program_days`**: `id`, `program_week_id`, `position`, `title`

**`program_day_items`**: `id`, `program_day_id`, `position`, `slot_key`, `exercise_id` *or*
`progression_id` (exactly one is set), `target_sets`, `target_min`, `target_max` (reps or seconds),
`target_load_kg`, `rest_seconds`, `notes`

`slot_key` identifies "the same exercise slot" across weeks and is preserved when a week is copied.

**`enrollments`** (you running a program): `id`, `program_id`, `started_on`, `training_weekdays`
(JSON, e.g. `[1,3,5]`), `next_program_day_id`, `status` (active, paused, completed, abandoned),
`ended_on`. A partial unique index allows only **one active enrollment**.

**`target_overrides`** (accepted suggestions): `id`, `enrollment_id`, `slot_key`, `target_min`,
`target_max`, `target_load_kg`, `created_at`, `source_suggestion_id`

**`suggestions`**: `id`, `enrollment_id`, `slot_key`, `session_id`, `kind` (see §7), `from_json`,
`to_json`, `status` (pending, accepted, edited, dismissed, superseded), `created_at`, `resolved_at`

### Logged workouts

**`sessions`**: `id`, `enrollment_id` (nullable), `program_day_id` (nullable; null means quick
workout), `title`, `local_date`, `started_at`, `ended_at`, `status` (in_progress, completed,
discarded), `effort` (1-10, nullable), `notes`

**`session_exercises`**: `id`, `session_id`, `exercise_id`, `position`, `slot_key` (nullable),
`progression_id` (nullable), `notes`

**`session_sets`**: `id`, `session_exercise_id`, `position`, `reps`, `duration_s`, `load_kg`,
`assist_label` (e.g. "red band"; nullable), `is_warmup`, `target_min`, `target_max`,
`target_load_kg`, `completed_at`

A set's targets are **copied in when the session is created**, so later edits to a program never
rewrite history.

**`personal_records`**: `id`, `exercise_id`, `type`, `value`, `load_kg`, `session_set_id`,
`local_date`. A cache that can be rebuilt from `session_sets` (§8).

### Body weight and settings

**`weight_entries`**: `id`, `local_date` (unique), `weight_kg`, `note`, `created_at`, `updated_at`

**`settings`** (key/value): `weight_unit`, `load_increment_kg` (default 2.5; 5 lb in lb mode),
`goal_weight_kg`, `week_start`, `weekly_workout_goal`, `default_rest_seconds` (default 90),
`timer_sound`, `keep_awake`, `last_backup_at`

**`weekly_goal_history`**: `effective_from`, `goal`. Lets past weeks keep the goal in force then (§8).

### Indexes

`sessions(local_date, status)`, `session_exercises(exercise_id)`,
`session_sets(session_exercise_id)`, `personal_records(exercise_id, type)`,
`suggestions(enrollment_id, status)`. `weight_entries(local_date)` is already unique.

### Migrations

Migrations are generated by `drizzle-kit` and applied at startup, before any screen renders.
Failure shows a recovery screen offering a backup export, and never wipes data. Each migration
gets a test that upgrades a fixture database from the previous version with its data intact.

---

## 6. Screens

Five tabs: **Today · Progress · Programs · Skills · Weight**. Settings opens from a gear on Today.

### Today
- Next program workout (week, day, exercises), with **Start**
- Rest-day note if today isn't a training weekday (you can still start)
- Resume banner for a workout in progress
- Pending suggestions, weekly goal progress, current streak, quick weight entry
- **Quick workout** button, and a backup reminder when one is due
- First run: choose units, then pick a starter program, build your own, or skip

### Active workout (the most-used screen)

```
┌────────────────────────────────────┐
│ Push Day · Wk 2 Day 1      24:13   │
│ ────────────────────────────────── │
│ Diamond Push-up       target 3×8-12│
│ Last time: 11, 10, 9               │
│  1   11 reps              ✓ done   │
│  2   [ 10 ]   [+ load]    ✓ log    │
│  3   [ 10 ]   [+ load]    ○        │
│ [+ Add set]                        │
│ ────────────────────────────────── │
│ ▶ Next: Tuck L-sit  3×15-20s       │
│ ┌────────────────────────────────┐ │
│ │ Rest  01:12    [-15] [+15] [Skip]││
│ └────────────────────────────────┘ │
└────────────────────────────────────┘
```

- Each input is prefilled from the target and previous session; **one tap on ✓ logs the set**
- Large steppers and targets of at least 44pt, usable one-handed
- Hold exercises get a start/stop stopwatch, with manual entry as an alternative
- Added weight and assist label sit behind a small control, shown only when relevant
- Add, skip, swap or reorder exercises mid-session
- **Every set is saved immediately**, so a crash or closed app loses nothing and offers Resume
- The screen stays awake (setting)

### Workout summary
Duration, sets, reps, hold time, new records, effort rating (1-10), notes, and suggestions to
accept, edit or dismiss.

### Progress
A **Day | Week | Month** control with previous/next paging, described in §9. Exercise detail and
weight charts link from here.

### Programs
List, program detail, and builder:
1. Name, length in weeks
2. Build week 1: add days, then add exercises or skill ladders with sets, targets and rest
3. **Copy week to all / to selected weeks**, then adjust any week; flag deload weeks
4. Enrolling: choose training weekdays and start date

### Skills
Ladders with your current level, progress towards the unlock target, the history of level-ups, and
manual level change. Custom ladders can be created.

### Weight
Large quick entry, latest value, change, goal distance, trend chart, and a scrollable history with
edit and delete.

### Settings
Units, week start, weekly goal, default rest, load increment, goal weight, timer sound, keep awake,
backup and restore, exercise library, about and safety note.

**Empty states:** every screen explains what will appear there and offers the next action.
**Destructive actions** (delete, discard, restore) always ask for confirmation.

---

## 7. Program and progression rules

### Running a program
- `next_program_day_id` points to the next workout. Completing or **skipping** it moves forward.
- Training weekdays only label days as training or rest. A late workout never creates a backlog.
- A session on a day that's not scheduled still counts.
- After the last day the enrollment is `completed`, and the app offers a restart, another program,
  or a summary.
- Starting a new program asks whether to end the current one. Only one can be active.

### Working out a target
When a session is created, for each item:
1. If the item is a skill ladder, take the exercise from your **current level** and its entry range.
2. If an accepted override exists for this enrollment and `slot_key`, the **latest one wins**.
   Otherwise use the value written in the program.
3. In a **deload week**, halve the sets (rounded up) and keep reps, time and load.

A level-up clears that slot's overrides, since the new exercise starts from its own entry range.

### Generating suggestions
Runs on **Finish**, for program slots only, counting non-warmup sets. At most one per slot.

Definitions:
- **Cleared:** at least `target_sets` completed, and each of the first `target_sets` reached `target_max`.
- **Missed:** fewer than `target_sets` sets reached `target_min`.

Rules, first match wins:

| # | Condition | Suggestion (`kind`) |
|---|---|---|
| 1 | Slot is a skill ladder with a next level, and the level's unlock target was met, unassisted, in **the last 2 sessions** of this slot | `level_up` |
| 2 | Cleared, with assistance used | `reduce_assistance` (a prompt to use a lighter band) |
| 3 | Cleared, exercise supports load, and current load > 0 | `add_load`: add one increment, reset to range minimum |
| 4 | Cleared, reps exercise | `add_reps`: raise min and max by 1 |
| 5 | Cleared, hold exercise | `add_time`: raise min and max by 5s |
| 6 | Missed in **3 sessions in a row** | `deload`: load −10% rounded to an increment; if no load, min and max −20% (rounded down, minimum 1 rep or 5s) |
| 7 | Otherwise | None |

Rule 4 stops applying once `target_max` reaches 20 reps with load available: the app then suggests
adding the first increment instead.

Deload-week sessions don't generate suggestions and don't count towards rule 6.

### Responding
- **Accept** writes an override (or level-up), applying to upcoming sessions only.
- **Edit** lets you change the values, then saves as accepted.
- **Dismiss** changes nothing.
- A suggestion left unanswered stays on Today until answered, or until a newer one for the same
  slot replaces it (`superseded`).

---

## 8. Records and streaks

### Personal records
Computed at Finish, excluding warm-ups and assisted sets:

| Type | Applies to | Value |
|---|---|---|
| `max_reps` | Reps exercises | Most reps in a set, tracked **separately for bodyweight and for each load** |
| `max_hold` | Hold exercises | Longest hold, same per-load split |
| `max_load` | Load-capable exercises | Highest added load with at least 1 rep or hold |
| `session_total` | All exercises | Most total reps or hold time in one session |

- **Editing or deleting a logged set** rebuilds that exercise's records from its full history.
- The first-ever log for an exercise sets a baseline without a "New PR" celebration.

### Streaks
- A week **counts** if completed workouts ≥ `weekly_workout_goal`.
- The streak is the number of consecutive counted weeks. The current week adds 1 once it meets the
  goal and never breaks the streak until it ends.
- Changing the goal applies from the current week on. Past weeks keep the goal in force then
  (`weekly_goal_history`, §5).
- Also shown: longest streak and total workouts.

---

## 9. Progress views

One set of **Period** functions in `src/domain/periods.ts` drives all three views. Everything on
screen reflects the selected period, so the numbers always agree.

**Counted data:** `completed` sessions and non-warmup sets only. An in-progress workout appears once finished.

**Metrics:** workouts, working sets, total reps, total hold time, training time, load volume,
records set, weight.

**Comparison with the previous period:** a period still in progress is compared with the **same
span** of the previous one (Monday-Wednesday against last Monday-Wednesday), so a new week doesn't
always look like a decline. Deltas show an arrow and a value, not color alone.

### Day
- Stat tiles: sets, reps, hold time, training time, and that day's weight
- Each session: title, duration, effort, and its sets against targets
- Record badges
- Empty state: "Rest day" with a link to log something

### Week
- Stat tiles: workouts vs goal, sets, reps, hold time, average weight, each with its delta
- **Columns: working sets per day.** Sets, because they're the one measure comparable across reps and holds
- **Ranked bars: sets by movement pattern** (push, pull, legs, core, skill)
- Top exercises, records, and program adherence (completed vs planned)

### Month
- Stat tiles, as for the week
- **Calendar heatmap** of working sets per day; tapping a day opens its Day view
- **Columns: working sets per week**
- **Weight line** with month start, end and change
- Records, level-ups, and ranked pattern bars

### Exercise detail
Range selector: 4 weeks, 12 weeks, 6 months, 1 year, all. Separate charts, never two scales on one
plot:
- Best set over time (reps or seconds)
- Total per session
- Max load, only if the exercise has been loaded

Sessions at different loads are marked on the best-set chart, since extra load can lower reps.
Also shows records and full history.

### Weight charts
Range selector: 30 days, 90 days, 1 year, all.
- **Raw entries as muted dots, and a 7-day trend line as the emphasis.** Each trend point is the
  mean of entries in the previous 7 calendar days, so daily fluctuation doesn't dominate.
- Points aren't invented for missing days; gaps of more than 14 days break the line.
- Goal weight is a labelled horizontal line.
- The y-axis fits the data rather than starting at zero (a change of 1 kg must be visible). Columns
  always start at zero.
- Day, week and month readouts show the value, average and change.

### Chart design rules

**Forms**

| Need | Form |
|---|---|
| Single headline number | Stat tile (value, delta, optional sparkline) |
| Value over time | Line |
| Amount per day or week | Columns, from zero |
| Sets per calendar day | Calendar heatmap, 5 steps, one hue |
| Comparing categories | Ranked horizontal bars, one hue, largest first |
| Not used | Pie or donut charts, dual axes |

**Colors** (validated with the dataviz palette checker against these surfaces; slots 1-3 pass all
hard checks in both themes)

| Role | Light | Dark |
|---|---|---|
| Surface | `#fcfcfb` | `#1a1a19` |
| Page | `#f9f9f7` | `#0d0d0d` |
| Primary text | `#0b0b0b` | `#f0efec` |
| Secondary text | `#52514e` | `#c3c2b7` |
| Muted (axes, raw dots) | `#898781` | `#898781` |
| Gridline | `#e1e0d9` | `#2c2c2a` |
| Axis/baseline | `#c3c2b7` | `#383835` |
| Main data series (slot 1) | `#2a78d6` | `#3987e5` |
| Slot 2, if a second series is ever needed | `#eb6834` | `#d95926` |
| Slot 3, if ever needed (light theme is 2.74:1, so requires direct labels) | `#1baf7a` | `#199e70` |
| Good / warning / critical (status only, always with an icon and text) | `#0ca30c` / `#fab219` / `#d03b3b` | same |

Heatmap scale, lightest to darkest: `#cde2fb`, `#86b6ef`, `#3987e5`, `#1c5cab`, `#0d366b` on light.
Dark theme uses its own steps, with more sets shown brighter; empty days use the surface with a
hairline outline. Dark steps get picked and checked for contrast in M5.

Most charts use **one series color plus gray**, because the reader is following one thing. Colors
stay tied to what they represent and never change based on rank or filter.

**Marks and touch**
- Lines 2px, markers at least 8px, thin columns with 4px rounded tops and a 2px gap
- Solid hairline gridlines, and direct labels only for the latest value and extremes
- Text always uses text colors, never the series color
- **Touch replaces hover:** press and drag for a crosshair that snaps to the nearest date, with a
  value readout; tap a column or cell. Hit targets of at least 44pt
- Everything in a tooltip also appears in a **"View as list"** table on every chart, and charts have
  screen-reader summaries such as "Weight down 0.8 kg this month"

---

## 10. Rest timer

- Starts automatically when a set is logged, using the slot's `rest_seconds` or the default.
- **Stores an absolute end time**, and displays the remaining time from it, so it stays correct when
  the app is backgrounded or the screen locks.
- On start, schedules a local notification for the end time. Skip, change or finish cancels or
  reschedules it.
- At zero in the foreground: haptic and optional sound, with no duplicate notification.
- Controls: −15s, +15s, skip. Changes affect this rest only.
- The first rest shows a short explanation with **Turn on alerts / Not now**, and only then does
  iOS ask for notification permission. It can be turned on later in Settings. If
  denied, the timer still works in the app and says alerts are off.
- **Device test needed:** Android may delay non-exact notifications under battery optimization, and
  silent mode affects sound on iPhone. M4 checks how accurate this is and whether it's acceptable.

---

## 11. Backup and restore

**Export:** writes `calisthenics-backup-YYYY-MM-DD.json` and opens the share sheet (Files, Drive,
email and so on).

```json
{
  "format": "calisthenics-tracker-backup",
  "formatVersion": 1,
  "schemaVersion": 1,
  "appVersion": "1.0.0",
  "exportedAt": "2026-12-24T10:00:00Z",
  "data": { "exercises": [], "sessions": [], "session_sets": [], "weight_entries": [] }
}
```

(`data` holds every table; the example is abbreviated.)

**Import:**
1. Pick a file. Validate it with zod: format, size limit, every row, and references between rows.
2. Show a preview: date range and counts of workouts, sets and weight entries, against what's
   on the phone now.
3. Confirm **replace all data** (merging isn't supported in this version).
4. Save an automatic safety copy of the current data.
5. Run the replacement in **one transaction**, so failure leaves the existing data untouched.
6. Rebuild records and reload.

- Older backups are upgraded through step-by-step transforms. A backup from a newer app version is
  rejected with a clear message.
- A reminder appears on Today if the last backup was over 30 days ago and new data exists. Without
  this, losing a phone would lose the history, since nothing else is guaranteed to hold a copy.

---

## 12. Starter content

All written originally for this app, stored as data in `src/content/`, and seeded in a versioned
step. Updates never overwrite your data.

### Exercise library (about 45)
- **Push:** wall, incline, knee, standard, diamond, archer, pseudo-planche, and decline push-ups;
  pike and elevated pike push-ups; handstand push-up (wall); bench dips, parallel-bar dips, ring dips
- **Pull:** scapular pull, dead hang (hold), active hang (hold), incline row, tuck row, negative
  pull-up, band-assisted pull-up, chin-up, pull-up, archer pull-up, weighted pull-up, muscle-up
- **Legs:** squat, split squat, lunge, step-up, Bulgarian split squat, assisted pistol, pistol, calf raise, glute bridge, nordic curl negative
- **Core:** plank (hold), side plank (hold), hollow hold, arch hold, dead bug, knee raise, hanging leg raise, toes-to-bar
- **Skill holds:** wall handstand, freestanding handstand, tuck L-sit, L-sit, frog stand, tuck planche, tuck front lever, tuck back lever

### Skill ladders (8)
Push-up, pull-up, dip, pistol squat, handstand, L-sit, front lever, planche.

Example, pull-up ladder:

| Level | Exercise | Entry target | Move up at |
|---|---|---|---|
| 1 | Dead hang | 20-30s | 3×45s |
| 2 | Scapular pull | 6-10 | 3×12 |
| 3 | Incline row | 6-10 | 3×15 |
| 4 | Negative pull-up | 3-5 | 3×8 |
| 5 | Band-assisted pull-up | 5-8 | 3×10 |
| 6 | Pull-up | 3-6 | 3×10 |
| 7 | Archer pull-up | 3-5 per side | 3×6 per side |
| 8 | Muscle-up | 1-3 | 3×5 |

### Starter programs

| Program | Length | Frequency | Structure |
|---|---|---|---|
| **Foundations** (beginner) | 8 weeks | 3 days | Full body A/B alternating; deload in week 4 and 8 |
| **Strength Builder** (intermediate) | 8 weeks | 4 days | Upper/Lower twice; deload in week 4 and 8 |
| **Skill Focus** (any level with basic strength) | 6 weeks | 3 days | Skill practice first, then strength; deload in week 6 |

Foundations, Full Body A: push-up ladder 3×6-10 · pull-up ladder 3×6-10 · squat 3×10-15 · plank
3×20-40s. Full Body B: dip ladder 3×5-8 · incline row 3×8-12 · lunge 3×8-12 · hollow hold 3×15-30s.
Rest of 60-120s throughout.

The full contents of all three get written as data in M6 and should be reviewed by you before use.

A short safety note appears in onboarding and About: this is general tracking, not medical advice;
stop if something hurts; start below your limit. Wrist, elbow and shoulder loading builds gradually
in the advanced skills.

---

## 13. Milestones

Each milestone ends in something you can check. Tests are written alongside the code.

### M0: Foundation and build proof

**Status: done (2026-12-24).** Verified on your iPhone through TestFlight: 11 of 11 native modules
working, data persists across app restarts, tab labels fully visible, dark mode correct.

- Create the Expo TypeScript project with the §2 versions, lint, formatting and `git`
- Set up theme tokens, tabs, SQLite + Drizzle, one migration, and the settings table
- **First, settle the SDK:** check which SDK your Expo Go supports, and pin the §2 versions to it
- **Prove the risky assumptions:** the `jest-expo` version works with this SDK; repository tests run
  on sql.js; TypeScript version; whether web preview works with `expo-sqlite`; the full §2 module
  list loads on the phone
- **Done when:** tests pass, and a hello-database screen runs on your phone through TestFlight, **or**
  the blocker is reported with what it takes to fix

### M1: Weight tracking

**Status: done (2026-12-24).** Verified on your iPhone through TestFlight.

- Unit handling, entry, history, edit and delete, goal weight, line chart with trend
- **Done when:** switching kg/lb converts everything without changing stored data; a trend test with gaps passes

### M2: Exercise library and logging

**Status: done (2026-12-24).** Verified on your iPhone through TestFlight, including force-quitting
mid-workout.

The active workout's keep-awake arrives with the rest timer in M4. Records and streaks arrive in M6.

- Seed exercises; library with custom exercises
- Active workout: reps, holds, load, assistance, immediate save, resume; quick workouts; summary
- **Done when:** killing the app mid-workout loses no logged set

### M3: Programs

**Status: code complete (2026-12-24); phone check pending, in the same build as M4.** Verified in tests
and the web preview, including a program run from first day to last and an upgrade test from the
database already on your phone. Starter programs, skill ladders and suggestions arrive in M6.

Differences from the original design:
- Targets are copied onto `session_exercises`, not each `session_sets` row, since a target applies to
  an exercise, and sets are only created as they're logged. History is protected the same way.
- Week count is taken from `program_weeks` rather than stored separately, so they can't disagree.
- Enrollments have no `paused` status: a missed day already waits, so pausing adds nothing for now.
- `target_overrides` and `suggestions` are added with M6, when they're first used.

- Schema, program detail, builder with week copy, enrollment, next-workout logic, Today screen, skip
- Target snapshots in sessions
- **Done when:** a multi-week program runs from first to last day in an integration test, and
  editing it afterwards leaves history unchanged

### M4: Rest timer

**Status: code complete (2026-12-24); phone check pending.** Verified in tests and the web preview,
including a rest surviving a reload and a real countdown to zero. Still to check on the iPhone:
the permission prompt, alerts with the screen locked and their accuracy, sound, haptics, keep-awake.

- Absolute-time timer, notification, haptics, controls, permission flow, keep-awake
- **Done when:** in a TestFlight build on your phone, alerts arrive with the screen locked, and
  measured accuracy is reported

### M5: Progress views
- Period functions, Day/Week/Month screens, chart components, exercise detail, list views, dark-theme heatmap steps
- **Done when:** totals match hand-calculated fixtures, including week-start settings and daylight
  saving dates; charts have been rendered and **visually checked** in both themes for label collisions and overflow

### M6: Skills, suggestions, records, streaks, starter programs
- Skill ladders, suggestion engine and UI, overrides, records with rebuild, weekly streaks, all starter content
- **Done when:** every rule in §7 and §8 has a test for both firing and not firing; you've reviewed the starter programs

### M7: Backup and restore
- Export, validation, preview, safety copy, transactional restore, reminder
- **Done when:** export → wipe → import restores identical data; corrupt and newer-version files are rejected with existing data untouched

### M8: Polish and release
- Onboarding, empty states, accessibility pass (screen reader, large text, contrast), icon, splash, performance
- Pick the final name and icon, then release through TestFlight
- **Done when:** the §15 checklist passes on both platforms

**Dependencies:** M0 → M1 → M2 → M3, then M4 and M5 can proceed independently after M2/M3; M6 needs
M3 and M5; M7 needs the schema stable (after M6); M8 is last.

---

## 14. Testing

| Level | Tool | Covers |
|---|---|---|
| Unit | Jest | Everything in `src/domain`: periods, suggestions, records, streaks, trends, units. Highest coverage target |
| Repository | Jest + sql.js | Real SQL, migrations, transactions, and backup round trips, using the generated migration files |
| Component | React Native Testing Library | Set logging, weight entry, suggestion responses |
| End-to-end | Maestro (on a device or emulator), if available | Complete a program workout; log weight; back up and restore |
| Manual on real phones | Checklist | Notifications, haptics, keep-awake, share sheet, file picker |

**Must-test edge cases**
- Week start on Monday and Sunday; year boundaries; leap day; 23- and 25-hour days
- Workout spanning midnight stays on its start date
- Travel across time zones keeps past dates
- Empty periods, a single data point, and long gaps in charts
- kg → lb → kg display doesn't alter stored values
- Editing or deleting a set that held a record
- Suggestions don't repeat when a finished session is reopened
- Backups that are truncated, have broken references, or come from a newer version
- Performance fixture: 5 years of data (about 780 sessions, 40,000 sets, 1,800 weights)

**Caveat:** sql.js is not the exact SQLite engine on the phone, so repository tests don't replace
the device checks.

---

## 15. Definition of done

- [ ] Complete a program workout in under 3 taps per set, one-handed
- [ ] Works with airplane mode on, with no account, for every feature
- [ ] Force-quitting mid-workout loses no logged set
- [ ] Day, week and month totals match the raw logged data
- [ ] Rest alert arrives with the screen locked on both platforms
- [ ] Progress tab opens in under 500 ms on the 5-year fixture, on a mid-range phone
- [ ] Backup restored on a **different phone** reproduces all history
- [ ] App upgrades preserve data
- [ ] All automated tests and type checks pass
- [ ] Screen reader labels on main flows; usable at large text sizes; both themes checked

---

## 16. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Each phone check needs a cloud build | Slower feedback, and limited free builds | Batch phone checks; rely on tests and the web preview in between |
| First build fails on Apple setup | Delays M0 | Steps in `docs/TESTFLIGHT.md`; this route hasn't been run end to end yet |
| Mirror and SDK version gaps | Install or build failures | Pinned versions and lockfile |
| Web preview behaves differently from phones, or doesn't work with `expo-sqlite` | Less visual checking here | Domain logic is tested in Node regardless; real phone checks are required |
| Android delays timer notifications | Late rest alerts | Measured in M4; foreground timer and haptic still accurate |
| Phone lost with no backup | All history lost | Backup reminder; this comes with choosing no cloud storage |
| iPhone distribution needs a paid account or a Mac | Harder to install on iPhone | Decide at M8 (§3); Android can go first |
| Scope: programs, builder and suggestions are the largest part | Long time to first usable app | M1-M2 are useful alone; program builder is separate from running programs |
| Suggestion rules feel wrong in practice | Annoying or unhelpful prompts | You always confirm; rules are isolated and easy to tune |

---

## 17. Still open

1. **App name and icon:** needed at the first TestFlight build. "Calisthenics Tracker" is a placeholder.

**Your setup:** iPhone, a Windows work laptop behind a company firewall, an Apple Developer account,
and a private GitHub repo (`samieremie/calisthenics-tracker`). Code moves by bundle file from this
machine to the laptop, then to GitHub.
