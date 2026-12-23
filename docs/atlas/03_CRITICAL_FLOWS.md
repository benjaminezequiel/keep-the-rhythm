# Critical Flows

## Flow 1: Typing in a note

**Trigger**: keystroke in a Markdown editor (`editor-change` event).

1. `src/main.ts:initializeEvents` dispatches to `handleEditorChange` (`src/core/events.ts:43`) — rejects non-`.md` and `excludedPaths` matches.
2. `checkDayChange()` (`src/core/activityTracker.ts:162`) rolls `state.today` over if the day (per `dayStartHour`) changed.
3. `applyCounts` (`src/core/events.ts:66`) counts words/chars (`getLanguageBasedWordCount`, `src/core/wordCounting.ts:198`), resolves the day's row via `resolveActivity`, and computes the delta with `takeDelta` against the last known counts.
4. Non-zero deltas update `wholeVault*Count` and call `scheduleFlush` (100 ms debounce, `src/core/events.ts:225`).
5. `flushNow` (`src/core/events.ts:231`) writes the row via `src/db/queries.ts`, runs streak checks, emits `REFRESH_TODAY`, and schedules `quietSave()` so `data.json` is written from the flushed DB.

**End state**: DB row and (debounced) `data.json` contain the new counts; sidebar slots refresh.
**Gotchas**: `06_GOTCHAS.md` — save must be scheduled after the DB flush, not on the event emit.

## Flow 2: Startup and restore

**Trigger**: plugin `onload`.

1. `onload` (`src/main.ts:123`) runs `loadInitialData` inside `enqueueLifecycle` so it cannot interleave with an in-flight `cleanupOnUnload`.
2. `loadInitialData` deep-clones loaded data immediately, backs up before migration when the schema differs, then `initDatabase` (`src/db/db.ts:26`) clears and repopulates IndexedDB from `data.json`.
3. `onLayoutReady` (registered after initialization) runs backups and `checkVaultCountStaleness`, which may trigger a whole-vault rescan.
4. Views, commands, events, and the three code-block processors are registered; a 30 s interval + `visibilitychange` keep `checkDayChange` fresh.

**End state**: DB mirrors `data.json`; sidebar and code blocks are live.
**Gotchas**: `06_GOTCHAS.md` — lifecycle serialization, `initDatabase` always clears.

## Flow 3: External `data.json` change (sync)

**Trigger**: another device/sync tool rewrites `data.json` (vault `modify` event on the plugin's `data.json` path).

1. `src/main.ts:initializeEvents` routes that specific path to `onExternalSettingsChange` (`src/main.ts:509`); other paths go through `handleVaultModify`. A reentrancy guard (`externalChangeInFlight`) drops nested triggers.
2. `onExternalSettingsChange` loads the external file, merges settings via `deepMergeSettings`, and merges stats with `mergeDailyActivities` (`src/core/syncMerge.ts:27`) — rename-aware, conflict-resolved by larger absolute change.
3. DB rows are upserted/deleted to match the merge result; `this.data.stats.dailyActivity` is refreshed from the DB.
4. `REFRESH_EVERYTHING` is emitted so sidebar and code blocks re-query.

**End state**: local state equals the merge of both copies; no double-counting of the same writing.
**Gotchas**: `06_GOTCHAS.md` — this handler had no caller until the E2E phase; `data.json` `modify` must not fall through to `handleVaultModify`.

## Flow 4: File rename / delete outside or inside the editor

**Trigger**: vault `rename` / `delete` events.

1. `handleFileRename` (`src/core/events.ts:330`) flushes pending activity first, then folds the old row into the new path only when start counts match and at least two `TimeEntry` changes overlap (guards against renaming distinct files).
2. `renameTrackedPath` (`src/core/activityTracker.ts:146`) moves in-memory baselines so the next edit does not recount from zero.
3. `handleFileDelete` (`src/core/events.ts:265`) flushes, then removes the row unless `ignoreDeletedFiles` is set; exclusion settings are deliberately not applied here.

**End state**: counts follow the file; no duplicate rows under both paths.
**Gotchas**: `06_GOTCHAS.md` — vault `create` for pre-existing files needs the DB-row check (fixed in `4e4bc62`).

## Flow 5: Code-block rendering (`ktr-heatmap`, `ktr-slots`, `ktr-entries`)

**Trigger**: a note containing a `ktr-*` code block is rendered.

1. Processors registered in `onload` call `createHeatmapCodeBlock` / `createSlotsCodeBlock` / `createEntriesCodeBlock` (`src/core/codeBlocks.ts`).
2. `parseSource` / `parseSlotQuery` / `parseQueryToJSEP` (`src/core/codeBlockQuery.ts`) turn the block body into slot configs or a jsep-compiled entry filter.
3. `mountCodeBlock` (`src/core/codeBlockMount.ts`) creates a React root; components query through `src/db/queries.ts` (heatmap via `fetchHeatmapActivities`, entries via `getActivityByDate`).
4. `onNodeUpdated` re-renders on block edits; `onNodeDestroyed` unmounts the root.

**End state**: block shows live data; editing the block re-renders without reload.
**Gotchas**: `06_GOTCHAS.md` — hooks must stay above early returns (React #310); per-root unmount identity.
