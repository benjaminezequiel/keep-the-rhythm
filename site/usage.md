---
layout: default
title: Quick start
description: Open the sidebar, set a goal and choose your statistics.
permalink: /usage/
---

# Quick start

Counting starts when the plugin is turned on. Text that was already in your notes isn't counted as written today, so your totals start at zero.

## Open the sidebar

Select the calendar icon in Obsidian's left ribbon, or run the command **Keep the Rhythm: Open sidebar view**. The panel opens on the right. Type in any note and **Today** goes up.

## Set a daily goal

Open **Settings → Keep the Rhythm** and change **Writing Goal**. It starts at 500 words. The bar under the **Today** slot fills as you get closer, and each day you reach the goal adds to your [streak]({{ '/goals/' | relative_url }}).

## Choose your statistics

Hover over a slot and select its settings icon to change what it shows. Select **+ ADD NEW SLOT** for another one, or drag slots to reorder them. [Slots]({{ '/slots/' | relative_url }}) lists every option.

<span id="data-slots"></span>

## Read the heatmap

Each cell is one day, and a stronger color means more writing. Hover over a cell for the exact count.

Selecting a cell opens that day's daily note, and **creates it if it doesn't exist**. You can turn this off with **Clicking a Cell Opens its Daily Note** in settings.

## Put it in a note

Run **Keep the Rhythm: Insert KTR Heatmap code block** in a note, or paste this:

````markdown
```ktr-heatmap
OPTIONS
WEEKS 26
```
````

[Using code blocks]({{ '/code-blocks/' | relative_url }}) covers the rest.
