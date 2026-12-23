# Atlas — keep-the-rhythm

## What Is This?

The `docs/atlas/` folder is a persistent context system — structured
documentation that helps engineers and LLM coding agents understand this
codebase quickly, without re-discovering the same traps each session.

## Files

| File | Purpose | Auto-generated? |
|------|---------|-----------------|
| `00_README.md` | This file — how to use the atlas | No |
| `01_ARCHITECTURE.md` | System overview, modules, layers | No |
| `02_DOMAIN_MODEL.md` | Core entities, vocabulary, state machines | No |
| `03_CRITICAL_FLOWS.md` | Happy-path call chains for top flows | No |
| `04_STATE_SOURCES_OF_TRUTH.md` | Where state lives + reconciliation rules | No |
| `05_EXTERNAL_DEPENDENCIES.md` | External systems/APIs | No |
| `06_GOTCHAS.md` | Known traps, race conditions, fragile zones | No |
| `07_TEST_MATRIX.md` | Test structure + how to prove correctness | No |
| `08_CHANGELOG_LAST_14_DAYS.md` | Recent changes summary | Yes |
| `repo-map.md` | Directory tree, router table, entrypoints | Partially (between AUTO markers) |

## How to Use

1. Start with `repo-map.md` to orient yourself.
2. Read the domain-specific doc for your task area.
3. Check `06_GOTCHAS.md` before modifying fragile areas.
4. Only then dive into source files.

## Maintenance

- Run `npm run atlas:generate` after structural changes.
- Run `npm run atlas:check` to verify auto-generated files are current.
- Update manual docs when architecture, flows, or state management changes.
- Never edit between the `AUTO:BEGIN`/`AUTO:END` markers in `repo-map.md` by hand.
