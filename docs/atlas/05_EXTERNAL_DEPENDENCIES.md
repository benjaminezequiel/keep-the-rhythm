# External Dependencies

## Package Dependencies

Runtime dependencies (from `package.json`):

| Package | Purpose | Version |
|---------|---------|---------|
| `dexie` | IndexedDB wrapper; `dailyActivity` table and indexes | `^4.0.11` |
| `dexie-react-hooks` | `useLiveQuery` for heatmap/entries reactivity | `^1.1.7` |
| `react` / `react-dom` | Sidebar and code-block UI | `^18.3.1` |
| `jsep` | Parses `ktr-entries` filter expressions into evaluators | `^1.4.0` |
| `uuid` | Unique IDs where needed | `^11.0.3` |
| `@radix-ui/react-tooltip` | Tooltips in the sidebar | `^1.2.3` |
| `react-transition-group` | Sidebar animations | `^4.4.5` |

Dev-only: `obsidian` (types + runtime for tests), `jest`/`ts-jest`, `fake-indexeddb`, `typescript`, `esbuild` (+ sass plugin), `eslint` + `eslint-plugin-obsidianmd`, `@playwright/test` (E2E, no downloaded browsers), `moment` (used through the Obsidian-window shim in `src/main.ts`/`src/utils/dateUtils.ts`), `patch-package`, `prettier`.

No other runtime dependencies may be added without explicit approval.

## External Services / Host APIs

### Obsidian API (`obsidian` package)
- **Used for**: plugin lifecycle, vault/workspace/editor events, `loadData`/`saveData`, code-block processors, settings tab, Daily Notes plugin access.
- **Integration point**: `src/main.ts` (all registrations), `src/utils/windowUtility.ts` (`createDailyNoteViaPlugin` via `internalPlugins.getPluginById("daily-notes")`).
- **If unavailable**: plugin cannot run — it is an Obsidian plugin. Heatmap-cell note creation falls back to a manual path when Daily Notes is absent (`src/utils/windowUtility.ts`).

### Obsidian Daily Notes (core plugin)
- **Used for**: applying templates when a heatmap cell creates a daily note.
- **Integration point**: `src/utils/windowUtility.ts:createDailyNoteViaPlugin`.
- **If unavailable**: falls back to creating the note at the configured daily-notes path without a template.

### IndexedDB (browser)
- **Used for**: the disposable activity cache (`src/db/db.ts`).
- **If unavailable**: `getDB()` throws `"Database not initialized..."` — treated as a programming error, not a runtime fallback; unit tests use `fake-indexeddb`.

### Electron / Chromium DevTools Protocol (E2E only)
- **Used for**: headless E2E tests driving real Obsidian 1.15.1 under Xvfb.
- **Integration point**: `e2e/harness.ts` (`chromium.connectOverCDP`, temp `--user-data-dir`, `obsidian.json` seeding).
- **If unavailable**: only the E2E suite is affected; unit tests and the build do not need it.
