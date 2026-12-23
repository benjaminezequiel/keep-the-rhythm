# Test Matrix

## Running Tests

```bash
npm run build && npm test && npm run lint   # required before every commit
npx jest test/sync.test.ts                   # one unit test file
npx playwright test --config e2e/playwright.config.ts --timeout 90000   # full E2E suite
npm run atlas:generate / npm run atlas:check  # keep this atlas current
```

Baseline (2026-12-22): 179 unit tests passing, lint 0 errors / 10 warnings. Any new lint warning counts as a regression. E2E suite: 10 specs.

## Test Structure

| Directory | What It Tests | Framework |
|-----------|--------------|-----------|
| `test/` | Unit tests for sync merge, streaks, word counting, settings, JSON writer, flush/pending races, caches, code-block mounting, external changes, fast switching, manual entries | Jest + `ts-jest`, `test/__mocks__/obsidian.ts`, `fake-indexeddb` |
| `e2e/` | Real Obsidian 1.15.1 under Xvfb via CDP: typing → `data.json`, quit, crash, fast switching, rename/delete, external `data.json` edits, sidebar live updates, `ktr-heatmap`/`ktr-entries` blocks | `@playwright/test` (no downloaded browsers) |
| `scripts/atlas/` | This atlas generator (zero-dependency Node) | `node scripts/atlas/generate_atlas.mjs` |

E2E details: `e2e/harness.ts` launches Obsidian with a temp `--user-data-dir`, seeds `obsidian.json` with a temp vault, enables the plugin via `app.plugins.setEnable`. `KTR_PLUGIN_DIR` points the harness at another build (used for the 0.2.16 baseline comparison). DB flush debounce is 100 ms (`src/core/events.ts:36`); JSON save debounce is 1000 ms, maxWait 10000 ms.

## Coverage Gaps

- **Obsidian's own UI** is not tested (by design): the E2E suite covers plugin behaviour, not Obsidian chrome.
- **Mobile rendering** is only covered indirectly via the heatmap-click → ENTRIES filter (#37, #111/#17); no device emulation.
- **Obsidian-git / external sync tools** are not tested (#124 explicitly out of scope).
- **Canvas files** are not counted (#71 deferred).

## Adding Tests

1. Write a failing test first for every bug fix; never delete, skip, or weaken a test to make a suite pass.
2. Unit tests: add `test/<area>.test.ts`, using the Obsidian mock and `fake-indexeddb` setup in `test/setup.ts`; keep tests deterministic (no real timers where a fake clock suffices).
3. E2E tests: add `e2e/<area>.spec.ts` using `launchObsidian`/`createNote`/`openNote`/`typeText`/`waitForDataJson` from `e2e/harness.ts`; scope DOM selectors to `.workspace-leaf.mod-active` and `:visible` (see `06_GOTCHAS.md`).
4. Run `npm run build && npm test && npm run lint` (and the E2E spec if behaviour touches the UI) before committing.
