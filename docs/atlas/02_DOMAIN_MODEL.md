# Domain Model

## Core Entities

### DailyActivity
- **Defined in**: `src/db/types.ts:1`
- **Key fields**: `id?` (Dexie auto-increment), `date` (`YYYY-MM-DD`, plugin "today" semantics), `filePath`, `wordCountStart` / `charCountStart` (baseline counts when tracking of this file/day began), `changes: TimeEntry[]`.
- **Lifecycle**: created by `resolveActivity` (`src/core/activityTracker.ts:38`) on first edit of a file/day; deltas appended by `flushNow` (`src/core/events.ts:231`); folded into a single row on rename (`handleFileRename`); removed on delete (`handleFileDelete`, unless `ignoreDeletedFiles`).
- **Uniqueness**: one row per `[date, filePath]` (compound indexes in `src/db/db.ts:16`).

### TimeEntry
- **Defined in**: `src/db/types.ts:10`
- **Key fields**: `timeKey` (five-minute bucket, `getCurrentTimeKey` in `src/utils/dateUtils.ts:63`), `w` (word delta), `c` (character delta).
- **Lifecycle**: appended per flush; merged by `timeKey` (same-bucket conflicts keep the larger absolute change, `src/core/syncMerge.ts`). Totals for a day/file are `start + sum(changes)`.

### Settings
- **Defined in**: `src/defs/types.ts:66`
- **Key fields**: `dailyWritingGoal`, `preferredUnit`, `enabledLanguages`, `startOfTheWeek` (`"MONDAY" | "SUNDAY"`), `heatmapConfig`, `sidebarConfig` (visibility + `SlotConfig[]`), `backupConfig`, `dayStartHour` (0–23), `excludedPaths` (one regex per line).
- **Lifecycle**: defaults from `DEFAULT_SETTINGS` (`src/defs/types.ts:189`); older `data.json` deep-merged by `deepMergeSettings`; written via `JsonWriter`. No new settings pages: options live in the existing Settings tab.

### SlotConfig
- **Defined in**: `src/defs/types.ts:98`
- **Key fields**: `index`, `option` (`TargetCount`), `unit` (`Unit`), `calc` (`CalculationType`). Rendered by `src/ui/components/Slot.tsx`; computed by `getCurrentCount` (`src/db/queries.ts`).
- **Lifecycle**: created/edited via sidebar controls; persisted in `settings.sidebarConfig.slots`. All `TargetCount` values include today (`dependsOnToday` in `src/db/queries.ts`).

### PluginData / stats
- **Defined in**: `src/defs/types.ts:105`
- **Key fields**: `settings`, `schema` (`"0.2"`), `stats` (`currentStreak`, `highestStreak`, `daysWithCompletedGoal`, `dailyActivity` mirror, `wholeVaultWordCount`/`wholeVaultCharCount`).
- **Lifecycle**: loaded in `loadInitialData` (deep-cloned immediately after `loadData()`), migrated if pre-schema, backed up on schema change, saved by `JsonWriter` after DB flushes.

### Streak
- **Defined in**: `src/core/streak.ts` (`findCompletedDays`, `updateStreakDays`) and `src/core/commands.ts:checkPreviousStreak`.
- **Key fields**: `currentStreak`, `highestStreak`, `highestStreakStartDate`/`EndDate`, `daysWithCompletedGoal` (date strings where the daily goal was met).
- **Lifecycle**: recomputed from `dailyActivity` on flush; `updateCurrentStreak` returns early when nothing changed.

### YearRecap
- **Defined in**: `src/core/yearRecap.ts` (pure), loaded by `loadYearRecap` in `src/main.ts`, rendered by `src/ui/components/YearRecap.tsx` inside `YearRecapModal`.
- **Cards**: `YearRecap.tsx` is the frame (pile, year, progress, shortcuts); the ordered card list is `RECAP_CARDS` in `src/ui/components/recap/cards.tsx`, and shared pieces are in `recap/parts.tsx`. All cards stay mounted, so locators and styles must be scoped to `.is-active` or `[data-card=...]`. The heatmap gets `days` as `data` and skips its query, so it never renders late.
- **Word field**: `recap/WordField.tsx` is a WebGL shader that falls back to plain squares; it only animates while its card is on top.
- **Estimates**: `src/core/recapEstimates.ts` (pure) turns characters into a length and words into pages, novels and reading time.
- **Export**: `recap/recapImage.ts` draws a 1080 x 1350 image, saved as an attachment or copied. It leaves out note names on purpose.
- **Liquid**: the dots of the first card float on a small wave simulation (`recap/liquid.ts`, one cell per dot; `LiquidDots.tsx` draws it for the first and the last card) that the pointer and clicks disturb; the shader only draws it. Off with reduced motion.
- **Card to share** (`ShareCard.tsx`, image in `shareImage.ts`): one dot per day from `getRecapDays`. The image reads positions, sizes and colors from the card on screen, so its look is only set in `recap.scss`. It is 4:5, and 9:16 on screens up to 500px wide; `getShareGrid` and the `aspect-ratio` of the field must agree. The edited texts are not stored.
- **Colors and dot shapes**: chosen next to the recap (below it in windows up to 820px wide) and only remembered while it is open. `looks.ts` has both lists. A shape is an SVG path (button, image) and a distance in the shader of `LiquidDots`; the two must match and keep the same order.
- **Hidden notes**: notes hidden on the overview are only remembered while the recap is open; the Top notes card still lists them.
- **Vertical heatmap**: `Heatmap` takes `vertical` to draw weeks as rows; the recap uses it where its heatmap is narrower than 360px, as on a phone.
- **Vault totals**: notes and words of the whole vault as it is now; `YearRecap.tsx` loads them after opening through `getWholeVaultCount`, so a slow count does not delay the dialog.
- **Mock data**: `npm run mock-data` adds made-up activity (`src/utils/mockActivity.ts`) to this vault's `data.json` and keeps a backup next to it.
- **Key fields**: totals, `activeDays` (days with a positive word change; `daysTracked` also counts days where a note was only opened), `longestStreak` (goal days inside the year), `months`/`weekdays`/`hours` (word sums), `topFiles` (up to 10).
- **Lifecycle**: computed on demand from `dailyActivity` per year, never stored. Dialogs sit outside the workspace element, so the view sets the `--light-N`/`--dark-N` color variables itself.

## Vocabulary

| Term | Meaning | Where Used |
|------|---------|-----------|
| "today" / plugin today | Calendar day shifted by `dayStartHour` | `effectiveToday`, `src/core/pluginState.ts:13` |
| `timeKey` | Five-minute bucket key for a `TimeEntry` | `src/utils/dateUtils.ts:63`, `src/db/types.ts` |
| `wordCountStart` / baseline | Counts when tracking of a file/day started; deltas are relative to it | `src/core/activityTracker.ts` |
| `REFRESH_TODAY` / `REFRESH_EVERYTHING` | UI refresh scopes: today only vs full re-query | `src/core/pluginState.ts:17` |
| `quietSave` | Schedule a `data.json` write via `JsonWriter` | `src/main.ts:614` |
| `wholeVault*Count` | Cached whole-vault totals, maintained incrementally | `src/core/events.ts:applyCounts` |
| `ktr-heatmap` / `ktr-slots` / `ktr-entries` | Code-block languages | `src/core/codeBlocks.ts` |
| `pastRangeCache` | Cache of past-only date ranges inside `getCurrentCount` | `src/db/queries.ts` |

## State Machines

### DailyActivity row lifecycle
```
first edit of file/day → resolveActivity creates row (start counts)
  → takeDelta appends TimeEntry on each flush
  → rename: row folded into target path (start counts + ≥2 overlapping changes)
  → delete: row removed (or kept if ignoreDeletedFiles)
  → external data.json merge: mergeDailyActivities reconciles rows
```

### Save lifecycle
```
DB flush completes → quietSave() → JsonWriter.schedule()
  → debounce 1000 ms, maxWait 10000 ms from first change
  → write data.json (stats.dailyActivity read from DB)
```
