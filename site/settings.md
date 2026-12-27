---
layout: default
title: Settings
description: Every Keep the Rhythm setting, with its default.
permalink: /settings/
---

# Settings

Open **Settings → Keep the Rhythm**. Changes are saved as you make them.

## General

| Setting | Default | What it does |
| --- | --- | --- |
| **Preferred Unit** | Words | Unit used by the sidebar, new slots and entries |
| **Enabled Languages** | Basic (Latin only) | Writing systems to count. See [Languages]({{ '/counting/#languages' | relative_url }}) |
| **Writing Goal** | 500 | Words per day for your [streak]({{ '/goals/' | relative_url }}) |
| **Don't count comments** | Off | Leaves text inside `%% comments %%` out of word counts |
| **Don't count tasks** | Off | Leaves whole task lines, such as `- [ ] buy milk`, out of word counts |
| **Ignore deleted files** | Off | When off, deleting a note you've opened or edited today subtracts its words from today |
| **Day starts at hour** | 0 | Hour from 0 to 23 when a new day begins |
| **Excluded paths** | Empty | Notes that are never tracked. See below |

Changes to counting apply from now on. They don't recalculate your history.

### Excluded paths

Enter one [regular expression](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions) per line. A note is skipped if any line matches some part of its path. Matching is case-sensitive, and invalid lines are ignored.

```text
^templates/
^archive/
\.excalidraw\.md$
```

These lines skip the `templates` and `archive` folders and all Excalidraw drawings. Excluded notes are also left out of the **Vault** total the next time it's recalculated. Days already recorded are kept.

## Heatmaps

{% include shot.html name="settings-heatmap" alt="The heatmap settings" width=675 %}

| Setting | Default |
| --- | --- |
| **Clicking a Cell Opens its Daily Note** | On |
| **Rounded Cells** | On |
| **Hide Month Labels** | Off |
| **Hide Weekday Labels** | Off |
| **Align heatmap cells to the left** | Off |
| **Custom Start Date** | None. The box shows today's date until you set one |
| **Default number of weeks displayed** | 52 |
| **Coloring Mode** | Gradual |
| **Intensity thresholds** | 100, 500, 1000 |
| **Light Theme Colors**, **Dark Theme Colors** | Greens |

[Heatmap]({{ '/heatmap/' | relative_url }}) explains each one with examples.

## Sidebar

**Show overview**, **Show today's entries** and **Show heatmap** turn the [sidebar]({{ '/sidebar/' | relative_url }}) sections on or off. All three start on.

## Backup

| Setting | Default | What it does |
| --- | --- | --- |
| **Automatic Backups** | On | Saves a copy of your data when the plugin starts and stops |
| **Backup Folder Path** | `.keep-the-rhythm` | Folder for backups, relative to your vault |
| **Maximum Number of Backups** | 3 | Older backups beyond this are deleted |
| **Backup Actions** | | Deletes old backups now, or restores one |

See [Data, sync and backups]({{ '/data/' | relative_url }}).
