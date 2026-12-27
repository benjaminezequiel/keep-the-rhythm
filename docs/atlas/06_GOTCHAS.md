# Gotchas

## Save Timing

### Schedule `quietSave()` after the DB flush, not on the refresh emit
- **File**: `src/core/events.ts:flushNow`, `src/main.ts:614`
- **Risk**: `saveDataToJSON` reads `dailyActivity` from the DB. Scheduling the save on `REFRESH_TODAY` races the DB write and persists stale counts (Step 3.1 typing-save race: only 2 of 3 typed words survived on 0.2.16).
- **Rule**: schedule the save inside `flushChangesToDB`/`flushNow` after the DB modify; `checkPreviousStreak` must call `quietSave()` when it adds days.
- **Why**: the emit is synchronous; the DB write is async.

### `JsonWriter` maxWait caps debounce starvation
- **File**: `src/core/jsonWriter.ts:12` (debounce 1000 ms, `maxWaitMs` 10000)
- **Risk**: continuous typing resets a pure debounce forever, so `data.json` never updates and a crash loses everything.
- **Rule**: maxWait starts on the first schedule of a burst and is not reset; `flush()` must swallow a rejected write so the queue is not poisoned and must always await an in-flight write.

## Lifecycle / Startup

### `onload` and `cleanupOnUnload` must be serialized
- **File**: `src/main.ts:52` (`enqueueLifecycle`), `src/main.ts:123`
- **Risk**: a re-onload's `initDatabase` clear running while the previous unload is still flushing drops in-flight counts.
- **Rule**: every load/unload step goes through the lifecycle chain; each unload step is individually guarded.

### `initDatabase` always clears — do not "optimize" it
- **File**: `src/db/db.ts:26`
- **Risk**: stale rows from a previous session survive and are written back by the next save.
- **Rule**: keep the unconditional `clear()`; repopulation from `data.json` is the only source.

### Backups and staleness checks run on `onLayoutReady`, after initialization
- **File**: `src/main.ts:146`
- **Risk**: `onLayoutReady` fires immediately when layout is already ready; running `checkVaultCountStaleness` before initialization reads an empty DB.
- **Rule**: register the callback only after `loadInitialData` completes.

## Tracking

### Vault `create` fires for pre-existing files on first index
- **File**: `src/core/events.ts:139` (`handleVaultCreate`)
- **Risk**: the zero-baseline seed recounted a pre-existing file's full content on every relaunch.
- **Rule**: use the zero baseline only when no DB row exists for `[today, file.path]`; otherwise use modify semantics.

### Same-`timeKey` conflicts: larger absolute change wins
- **File**: `src/core/syncMerge.ts:27` (`mergeDailyActivities`)
- **Risk**: naive last-writer-wins loses counts when two devices edit the same five-minute bucket.
- **Rule**: compare `|w|`, then `|c|`; ties keep the incoming value so merges converge; the merge must be idempotent.

### Rename detection needs ≥2 overlapping changes
- **File**: `src/core/events.ts:330` (`handleFileRename`)
- **Risk**: a single-slot rename is indistinguishable from two distinct files; folding it can corrupt both rows.
- **Rule**: require same date, matching start counts, and ≥2 identical overlapping changes; best unique candidate wins, ties are rejected.

### `takeDelta` defaults prev to current counts
- **File**: `src/core/activityTracker.ts:87`
- **Risk**: without a baseline (e.g. after a fast file switch), the delta is computed against the current counts and reads as 0 — correct only because `resolveActivity` seeds the baseline first.
- **Rule**: always resolve the activity before taking the delta; do not reorder `applyCounts`.

### `editor-change` can carry part of a note
- **File**: `src/core/events.ts` (`isWholeNoteEditor`), `src/main.ts` (`initializeEvents`)
- **Risk**: Kanban and Lineage edit one card in an editor whose `info.file` is the whole board; counting that text as the file recorded large negative deltas (#89).
- **Rule**: only count an editor that is its tab's own view; everything else is counted by `handleVaultModify` when the file is saved.

### Excluded paths are not applied to deletes
- **File**: `src/core/events.ts` (`isExcludedFile` used by editor/vault-modify handlers only)
- **Risk**: an excluded file's row would linger forever if delete handling also filtered.
- **Rule**: `handleFileDelete` must not consult `excludedPaths`.

## React / UI

### Hooks must stay above early returns
- **File**: `src/ui/components/Heatmap.tsx`
- **Risk**: a `useMemo` after the `!heatmapData` early return changed the hook count once the live query resolved, crashing the whole sidebar with React error #310.
- **Rule**: all hooks above conditional returns; add a test/E2E check when restructuring render paths.

### Hidden leaves contain duplicate DOM
- **File**: `e2e/harness.ts` (`openNote`), `e2e/codeblocks.spec.ts`
- **Risk**: Obsidian keeps previous editors in the DOM (`getLeaf(true)`); raw `querySelector` matches hidden copies, and source-mode code-block embeds linger as zero-width twins.
- **Rule**: scope selectors to `.workspace-leaf.mod-active` and `:visible`; `:visible` is a Playwright pseudo-selector, not valid in raw `querySelectorAll`.

## Sync / External Changes

### `onExternalSettingsChange` needs a caller
- **File**: `src/main.ts:417` (`initializeEvents`), `src/main.ts:509`
- **Risk**: the handler existed but was never called, so external `data.json` edits (sync tools) were silently ignored until the E2E phase wired it.
- **Rule**: the vault `modify` handler routes `file.path === \`${manifest.dir}/data.json\`` to it, guarded by `externalChangeInFlight`; the extension check already excludes `data.json` from `handleVaultModify`.

## Environment

### No Node/Electron APIs in `src/`
- **Rule**: keep `src/` Obsidian-API-only; Node/Electron access belongs in `e2e/` or `scripts/` only.

### E2E environment specifics
- **File**: `e2e/harness.ts`, `e2e/playwright.config.ts`
- **Risk**: Obsidian 1.15.1 headless needs Xvfb, `--no-sandbox --disable-gpu --remote-debugging-port=0`, a temp `--user-data-dir`, and `obsidian.json` seeding (no `--vault` flag). Graceful quit is `workspace:close-window`; `app:quit` returns `false`. Crash = SIGKILL.
- **Rule**: keep `--timeout` ≤ 90 s; serialize test execution (concurrent `npm run build` in globalSetup races on `main.js`).
