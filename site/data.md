---
layout: default
title: Data, sync and backups
description: Where your statistics are kept, how devices are merged, and how to restore a backup.
permalink: /data/
---

# Data, sync and backups

## Where your data is

Everything is in one file in your vault:

```text
.obsidian/plugins/keep-the-rhythm/data.json
```

It holds your settings and, for each note and day, how many words and characters changed. It contains note paths, but not their text. The plugin doesn't send your data anywhere.

## Sync between devices

To share statistics, your sync tool must include the `data.json` file above. In **Obsidian Sync**, turn on syncing for installed community plugins on each device. Other tools must include the hidden `.obsidian` folder.

When a newer file arrives, the plugin merges it with what's on the device:

- Days and notes from both devices are kept.
- If both devices changed the same note in the same five minutes, the larger change is kept. They aren't added together.
- Completed goal days from both devices are kept.
- Settings come from the file that arrived.

An entry you delete on one device can come back if another device still has it.

## Backups

With **Automatic Backups** on, the plugin saves a copy when it starts and when it stops, unless an identical one exists. Backups are named by date, such as `backup-2026-03-15-0.2.json`, with one file per day.

They go in `.keep-the-rhythm` at the top of your vault. The folder is hidden because its name starts with a dot. The newest three are kept, and you can change both under **Settings → Keep the Rhythm → Backup**.

## Restore a backup

1. Open **Settings → Keep the Rhythm → Backup**.
2. Next to **Backup Actions**, select **Restore a backup…**.
3. Choose a backup.

This replaces your current history **and settings**. Your current data is backed up first if automatic backups are on, so you can go back.

Backups from versions with an older data format can't be restored this way.

## Start over

1. Turn off the plugin in **Settings → Community plugins**.
2. Move `data.json` out of the plugin's folder.
3. Turn the plugin back on.

Keep the moved file until you're sure you don't need it.
