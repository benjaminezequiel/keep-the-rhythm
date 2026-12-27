---
layout: default
title: Sidebar
description: The Keep the Rhythm panel and its three sections.
permalink: /sidebar/
---

# Sidebar

The sidebar has three sections, from top to bottom:

| Section | What it shows |
| --- | --- |
| [Slots]({{ '/slots/' | relative_url }}) | Statistics such as today, this week or your streak |
| [Heatmap]({{ '/heatmap/' | relative_url }}) | One cell per day, colored by how much you wrote |
| [Entries]({{ '/entries/' | relative_url }}) | The notes you changed today |

{% include shot.html name="sidebar" alt="The sidebar, with slots, heatmap and entries" width=406 %}

Open it from the calendar icon in the left ribbon, or with the command **Open sidebar view**. Like any Obsidian panel, you can drag it to another place.

## Hide a section

Under **Settings → Keep the Rhythm → Sidebar**, turn off **Show overview** (the slots), **Show heatmap** or **Show today's entries**.

## See the entries for another day

1. Select the calendar icon in the entries header.
2. Select a day in the heatmap. The list changes to that day.
3. Select the calendar icon again to go back to today.

While this is on, selecting a cell doesn't open the daily note.

## Switch between words and characters

The heatmap and entries each have a unit button, which appears on the heatmap when you hover over it. It changes the view until you close it. To change the default, use **Preferred Unit** in settings.
