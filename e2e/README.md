# End-to-end tests (Step 9)

These tests drive a real Obsidian instance and therefore cannot run
in the sandbox used for the overnight run (no Obsidian install, no
display). They are intentionally kept out of `npm test`.

## Runner decision

Automate later with **Playwright driving Obsidian's Electron build**
against a throwaway test vault with this plugin copied into
`<vault>/.obsidian/plugins/keep-the-rhythm/`. Rationale:

- Obsidian has no official headless E2E API; the Electron UI is the
  only surface that exercises editor events, vault events, and the
  Daily Notes template path faithfully.
- A unit-level Obsidian mock (used by `npm test`) cannot catch
  regressions in event registration, `onLayoutReady` ordering, or
  `vault.create` vs Daily Notes behaviour.

Prerequisites: an Obsidian install, a writable test vault, and the
plugin built (`npm run build`) and copied into the vault's plugin
folder. Until that harness exists, the manual checklist in
`../REPORT.md` is the E2E gate.

## Smoke tests (manual, in order)

1. Plugin loads in an empty vault, sidebar view opens, no console errors.
2. Typing flow: type in a note, slot values update, `data.json`
   contains today's `dailyActivity`.
3. Rename/delete flow: rename and delete a tracked file; totals stay
   correct, no double-count.
4. Settings flow: change a setting (e.g. daily goal), reload, setting
   persists.
5. External edit: modify a note in an external editor; the change is
   counted without opening it in Obsidian.
