# State — Sources of Truth

## `data.json` (vault file)
- **Location**: `<plugin dir>/data.json` (`this.manifest.dir`); schema `"0.2"`.
- **Stores**: `settings`, `stats` (streaks, `dailyActivity` mirror, `wholeVault*Count`).
- **Written by**: `JsonWriter` (`src/core/jsonWriter.ts`) via `quietSave()` in `src/main.ts:614`, scheduled only after DB flushes.
- **Read by**: `loadInitialData` on startup; `onExternalSettingsChange` when another tool rewrites it.
- **Consistency**: authoritative across sync tools. Never hand-edit the schema; never rename/remove stored fields.

## IndexedDB (`KTRDatabase-<hash(vaultKey)>`)
- **Location**: browser storage, name hashed from the vault path (`src/db/db.ts:13`).
- **Stores**: `dailyActivity` rows (`++id, date, filePath, [date+filePath], [filePath+date]` indexes).
- **Written by**: `src/db/queries.ts` from `src/core/events.ts` flushes and `onExternalSettingsChange`.
- **Read by**: all React components through `src/db/queries.ts` (never directly).
- **Consistency**: disposable cache. `initDatabase` always clears it and repopulates from `data.json`; stale rows must never survive a reload.

## In-memory plugin state (`state`, `src/core/pluginState.ts`)
- **Location**: module singleton `state`.
- **Stores**: plugin instance, `today` (via `effectiveToday` / `dayStartHour`), current activity, event listeners.
- **Written by**: `src/main.ts`, `src/core/activityTracker.ts` (`setCurrentActivity`), `checkDayChange`.
- **Read by**: React components, event handlers, `src/db/db.ts` (vault key).
- **Consistency**: session-only; rebuilt on every load.

## Activity tracker baselines (`src/core/activityTracker.ts`)
- **Location**: module maps `activities`, `inFlight`, `lastCounts`, `generations`.
- **Stores**: last known word/char counts per `[date, filePath]` and in-flight `resolveActivity` promises.
- **Written by**: `resolveActivity`, `takeDelta`, `applyManualDelta`, `renameTrackedPath`, `forgetFile`.
- **Read by**: `applyCounts` in `src/core/events.ts` to compute deltas.
- **Consistency**: session-only; a manual delta bumps a per-key generation so a mid-read re-read installs only if still current.

## `pastRangeCache` (`src/db/queries.ts`)
- **Location**: module-level cache inside the query layer.
- **Stores**: sums for date ranges that do not include today.
- **Written by**: `sumRangeCached` with a bounded retry (3 retries, then return latest scan uncached).
- **Read by**: `getCurrentCount` for `TargetCount` ranges.
- **Consistency**: invalidated on `REFRESH_EVERYTHING`; generation-checked across the whole today-ending branch. Today-including ranges are never served from cache.

## Whole-vault scan (`checkVaultCountStaleness`, `src/main.ts:196`)
- **Location**: transient during `onLayoutReady`.
- **Stores**: nothing persistent directly; folds mid-scan deltas into final totals via `noteVaultCountEdit` (called from `handleEditorChange`).
- **Read by**: startup only.
- **Consistency**: edits to already-read files are folded in; edits to unread files are ignored (they will be read at their turn).

## Reconciliation Rules

- **`data.json` wins over IndexedDB at startup** — DB is cleared and rebuilt; never preserve stale rows.
- **External `data.json` merges, never overwrites** — `mergeDailyActivities` (`src/core/syncMerge.ts`) reconciles rows; larger absolute change wins same-`timeKey` conflicts; stale duplicates fully contained in another payload row are skipped.
- **DB flush wins over save scheduling** — `quietSave()` is scheduled after DB writes, because `saveDataToJSON` reads `dailyActivity` from the DB.
- **Local baselines win over re-reads mid-flight** — `resolveActivity` installs a re-read only if its generation is still current.
