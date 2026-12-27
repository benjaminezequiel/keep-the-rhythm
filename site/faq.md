---
layout: default
title: Troubleshooting and FAQ
description: Fixes for common problems and answers to common questions.
permalink: /faq/
---

# Troubleshooting and FAQ

## Troubleshooting

### Nothing is being counted

- Check that the note's writing system is on in **Enabled Languages**. For example, Cyrillic text counts as zero with the default setting. See [Languages]({{ '/counting/#languages' | relative_url }}).
- Check that the note isn't covered by **Excluded paths**.
- Remember that only changes count. Opening an existing note adds nothing.

### A code block is blank or ignores an option

- **Blank slots block:** one of the names is misspelled. A single wrong name hides the whole block.
- **Characters show as words:** use `CHAR` and `WORD`, not `CHARS` and `WORDS`.
- **An average shows a total:** include the unit, as in `CURRENT_MONTH, WORD, AVG`.
- **An option does nothing:** remove any comment after it, and check that it's in capitals and on its own line.
- **An empty filtered heatmap:** check the capital letters in the path, and see the [limits of filters]({{ '/code-blocks/filters/#limits' | relative_url }}).

### Today's count is negative

You removed more than you wrote, or deleted a note. To keep deleted notes from affecting your totals, turn on **Ignore deleted files**.

### A count is wrong

[Add an entry by hand]({{ '/entries/#add-an-entry-by-hand' | relative_url }}) to correct it, using a negative number to subtract. You can also delete the entry.

### My streak is missing a day

Run **Check writing goal from previous days**. It adds any past day that meets your current goal.

### Selecting a heatmap cell does nothing

Turn on Obsidian's **Daily notes** core plugin, and check that **Clicking a Cell Opens its Daily Note** is on.

### My devices show different numbers

Check that your sync tool includes `.obsidian/plugins/keep-the-rhythm/data.json`, and that the plugin is up to date on every device. See [Sync between devices]({{ '/data/#sync-between-devices' | relative_url }}).

### My history is gone

[Restore a backup]({{ '/data/#restore-a-backup' | relative_url }}). Do this soon, because only the newest few are kept.

## FAQ

### Can it count what I wrote before installing it?

Not automatically, because notes don't record when each word was written. You can [add past days by hand]({{ '/entries/#add-an-entry-by-hand' | relative_url }}).

### Can the week start on Monday?

There isn't a setting for it in 1.0.1. The sidebar heatmap and **This Week** start on Sunday.

### Does it work on mobile?

Yes. To combine statistics from your phone and computer, set up [sync]({{ '/data/#sync-between-devices' | relative_url }}).

### Why not use Better Word Count?

I built this plugin after finding that Better Word Count, while useful, had issues with Obsidian Sync: stats would get overwritten when switching between devices. Keep the Rhythm saves and merges data across devices instead.

## Still stuck?

See how to [report a bug]({{ '/contributing/#report-a-bug' | relative_url }}).
