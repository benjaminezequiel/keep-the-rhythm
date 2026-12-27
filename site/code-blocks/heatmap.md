---
layout: default
title: Heatmap block
description: Options for the ktr-heatmap code block.
permalink: /code-blocks/heatmap/
---

# Heatmap block

`ktr-heatmap` draws a [heatmap]({{ '/heatmap/' | relative_url }}) in a note. It has two optional parts: a [filter]({{ '/code-blocks/filters/' | relative_url }}), then the options.

````markdown
```ktr-heatmap
filePath starts_with "journal/"

OPTIONS
COLORING_MODE liquid
SQUARED_CELLS
WEEKS 26
```
````

{% include shot.html name="block-heatmap" alt="The heatmap made by this block" width=360 %}

Anything you leave out follows your plugin settings, with two exceptions: labels are shown unless you hide them, and the unit is words.

## Options

| Option | What it does |
| --- | --- |
| `WEEKS 26` | Number of weeks to draw |
| `START_DATE 2026-01-01` | Starts at this date instead of ending with this week |
| `COLORING_MODE liquid` | `gradual`, `liquid`, `stops` or `solid`, in lowercase |
| `STOPS 100, 500, 1000` | Low, medium and high [thresholds]({{ '/heatmap/#thresholds' | relative_url }}) |
| `ROUNDED_CELLS` | Round cells |
| `SQUARED_CELLS` | Square cells |
| `HIDE month_labels, weekday_labels` | Hides either or both sets of labels |
| `CENTER` | Centers the heatmap in the note |
| `UNIT CHAR` | Counts characters. Use `UNIT WORD` for words |

`STOPS` also accepts two values (low and high) or one (high only).

## Examples

### A whole year

A year can touch 53 weeks, so use `WEEKS 53`:

````markdown
```ktr-heatmap
OPTIONS
START_DATE 2026-01-01T00:00
WEEKS 53
```
````

The first cell is the start date, and the weekday labels shift to match.

{% include shot.html name="block-heatmap-year" alt="A 53-week heatmap with its first weeks cut off" width=590 %}

53 weeks are wider than a note with **Readable line length** on, so the first weeks are cut off, as shown here. To see them all, turn that option off in **Settings → Editor**, or use fewer weeks. To cut off the last weeks instead, turn on **Align heatmap cells to the left** in the plugin settings.

> **Why `T00:00`?** In time zones behind UTC, such as the Americas, a plain date starts the heatmap one day early in 1.0.1. Adding `T00:00` fixes it everywhere.

### A small heatmap without labels

````markdown
```ktr-heatmap
OPTIONS
HIDE month_labels, weekday_labels
WEEKS 12
CENTER
```
````

{% include shot.html name="block-heatmap-small" alt="A 12-week heatmap without labels" width=160 %}

### Did I write today?

Solid coloring with a low threshold of 1 marks every day with any progress:

````markdown
```ktr-heatmap
OPTIONS
COLORING_MODE solid
STOPS 1, 1000
```
````
