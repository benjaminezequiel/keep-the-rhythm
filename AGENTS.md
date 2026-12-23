# Agent On-Ramp

## Context Atlas

Persistent context lives in `docs/atlas/`. Read it before coding:

1. `docs/atlas/repo-map.md` — tree, entrypoints, "Where to Look for X", Danger Zones.
2. The relevant atlas doc: `01_ARCHITECTURE`, `02_DOMAIN_MODEL`, `03_CRITICAL_FLOWS`, `04_STATE_SOURCES_OF_TRUTH`, `05_EXTERNAL_DEPENDENCIES`, `07_TEST_MATRIX`.
3. Check `docs/atlas/06_GOTCHAS.md` before touching fragile areas (save timing, lifecycle, tracking baselines, sync merge, React hooks, schema `"0.2"`).
4. Only then dive into source files.

After structural changes, regenerate and verify:

```bash
npm run atlas:generate
npm run atlas:check
```

Update manual atlas docs when architecture, flows, or state management changes.

## Working Rules

- `npm run build && npm test && npm run lint` must pass before every commit (baseline: 0 errors, 10 warnings; unit suite 179 tests at last count).
- One task per commit; failing test first for bug fixes; never delete/skip/weaken a test.
- Never push, open PRs, bump versions, or edit `versions.json`, `manifest.json`, or `site/`.
- `data.json` schema `"0.2"` is sacred: no schema-string change, no stored-field rename/removal. No new runtime dependencies; no Node/Electron APIs in `src/`.
- Update `PLAN.md` and `NOTES.md` in the same commit as code changes.
- Remaining work is tracked in `TODO.md`; the year recap lives on the `year-recap` branch.
