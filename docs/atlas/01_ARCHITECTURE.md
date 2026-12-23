# Architecture

## Overview

Keep the Rhythm is an Obsidian plugin (TypeScript + React, bundled with
esbuild into a single `main.js`) that tracks daily word/character counts
per note and visualizes them as a heatmap, slot statistics, and entry
lists — in the sidebar and in `ktr-heatmap` / `ktr-slots` / `ktr-entries`
code blocks. The source of truth is the plugin's `data.json` in the
vault; an IndexedDB cache is rebuilt from it on every load, so counts
survive sync tools that overwrite `data.json`.

## Components

### Plugin entry point
- **Purpose**: lifecycle (`onload`/`onunload`), event/command/view/code-block registration, external-`data.json` merge, saving.
- **Location**: `src/main.ts` — `onload` (line 123), `initializeEvents` (417), `onunload` (465), `onExternalSettingsChange` (509), `quietSave` (614).
- **Communicates with**: everything, via `state` (`src/core/pluginState.ts`) and the `EVENTS` bus.

### Tracking core
- **Purpose**: turn editor/vault changes into per-day, per-file activity rows.
- **Location**: `src/core/events.ts` (handlers + debounced flush), `src/core/activityTracker.ts` (delta baselines, in-flight dedup), `src/core/wordCounting.ts` (language-aware counts).
- **Communicates with**: `src/db/queries.ts` for persistence; emits `REFRESH_TODAY` / `REFRESH_EVERYTHING` via `state`.

### Persistence layer
- **Purpose**: IndexedDB cache and the single query API for the UI.
- **Location**: `src/db/db.ts` (Dexie, vault-scoped database name), `src/db/queries.ts` (all reads/writes, incl. `pastRangeCache`), `src/db/types.ts` (`DailyActivity`, `TimeEntry`).
- **Communicates with**: `src/core/events.ts` (writes) and React components (reads, via `dexie-react-hooks`).

### Saving layer
- **Purpose**: write `data.json` and backups without losing typing or thrashing disk.
- **Location**: `src/core/jsonWriter.ts` (`JsonWriter`: debounce + maxWait, poison-proof queue), `src/core/startupBackup.ts`, `src/main.ts` (`backupDataToVaultFolder`).
- **Communicates with**: `state.plugin` only; scheduled after DB flushes (see `06_GOTCHAS.md`).

### UI
- **Purpose**: sidebar (slots, entries, heatmap) and code-block rendering.
- **Location**: `src/ui/views/PluginView.ts`, `src/ui/components/` (`Slot.tsx`, `Heatmap.tsx`, `Entries.tsx`, …), `src/core/codeBlocks.ts` + `src/core/codeBlockMount.ts` + `src/core/codeBlockQuery.ts` (jsep query language), `src/ui/settings/`.
- **Communicates with**: `src/db/queries.ts` for data, `state` for events; never touches IndexedDB directly (verified Step 4.2).

### Types and settings
- **Purpose**: settings/data shapes, defaults, deep merge of older `data.json`.
- **Location**: `src/defs/types.ts` (`Settings`, `PluginData`, `SlotConfig`, `deepMergeSettings`), `src/utils/migrateData.ts` (pre-schema formats).
- **Communicates with**: `src/main.ts` (load/save), `src/ui/settings/`.

## Communication Patterns

- **Event bus**: `state.on/off/emit` (`src/core/pluginState.ts`) with the typed `EVENTS` map (`REFRESH_EVERYTHING`, `REFRESH_TODAY`). UI subscribes; tracking emits.
- **Shared plugin state**: the singleton `state` holds the plugin instance, `today` (honouring `dayStartHour`), and the current activity. React reads through it; this is the main coupling point.
- **Vault events**: Obsidian `vault`/`editor-change`/`workspace` events are registered in `src/main.ts:initializeEvents` and dispatched to `src/core/events.ts` handlers.
- **Code blocks**: registered with `registerMarkdownCodeBlockProcessor` in `onload`; mounted by React roots in `src/core/codeBlockMount.ts`.

## Key Decisions

- **`data.json` is the source of truth, IndexedDB is a disposable cache.** `initDatabase` always clears the DB and `initializeDataFromJSON` repopulates it (`src/db/db.ts:26`). Tradeoff: whole-vault rescans on load; benefit: sync conflicts merge instead of overwriting.
- **Schema `"0.2"` is sacred.** No schema-string change and no stored-field rename/removal; older files are deep-merged against defaults (`src/defs/types.ts:deepMergeSettings`).
- **Debounced, delta-based tracking.** Only non-zero deltas since the last known counts are stored as `TimeEntry` rows; saves are scheduled after DB flushes, with a maxWait cap. Tradeoff: complexity in `activityTracker`/`jsonWriter`; benefit: quit/crash safety.
- **No new runtime dependencies.** Everything beyond the base stack (`dexie`, `react`, `jsep`, `uuid`, `@radix-ui/react-tooltip`) is a devDependency.
