---
layout: default
title: Heatmap
description: Coloring modes, thresholds, colors and layout of the writing heatmap.
permalink: /heatmap/
---

# Heatmap

The heatmap shows one cell per day and one column per week. By default it covers the last 52 weeks and ends with the current one. Today has an outline. In a narrow panel, the oldest weeks are cut off.

Hover over a cell for its date and count. Hover over a month or weekday label to dim everything else.

These settings are under **Settings → Keep the Rhythm → Heatmaps**. A [heatmap block]({{ '/code-blocks/heatmap/' | relative_url }}) can override most of them for one note.

## Coloring modes

**Coloring Mode** decides how a day's count becomes a color. The examples below use the same data and the default thresholds of 100, 500 and 1000.

### Gradual

The color gets stronger between the low and high thresholds. This is the default.

{% include shot.html name="heatmap-gradual" alt="Gradual coloring" width=528 %}

### Liquid

Each cell fills from the bottom, like a glass.

{% include shot.html name="heatmap-liquid" alt="Liquid coloring" width=528 %}

### Stops

Five fixed colors, with a step at each threshold.

{% include shot.html name="heatmap-stops" alt="Stops coloring" width=528 %}

### Solid

One color for every day that reaches the low threshold.

{% include shot.html name="heatmap-solid" alt="Solid coloring" width=528 %}

## Thresholds

| Mode | Empty | Full color | In between |
| --- | --- | --- | --- |
| Gradual, Liquid | Up to **low** | From **high** | Blends evenly |
| Stops | 0 | From **high** | Three steps, divided at **low** and **medium** |
| Solid | Below **low** | From **low** | None |

A good start is to set **high** to a strong writing day, so that your best days stand out.

> **Solid mode in 1.0.1:** the settings show only the high threshold, but the color depends on the low one. To change it, switch to another mode, set the low threshold, and switch back.

## Colors

Light and dark themes have separate colors. The number of color pickers depends on the mode: two for Gradual and Liquid, five for Stops, and one for Solid. The arrow button next to them restores the defaults.

## Cell shape

Turn off **Rounded Cells** for squares.

{% include shot.html name="heatmap-squared" alt="A heatmap with square cells" width=528 %}

## Range and layout

| Setting | What it does |
| --- | --- |
| **Default number of weeks displayed** | How many columns to draw |
| **Custom Start Date** | Starts at a fixed date instead of ending with this week |
| **Hide Month Labels**, **Hide Weekday Labels** | Removes the labels |
| **Align heatmap cells to the left** | Keeps the oldest weeks visible in a narrow panel, instead of the newest |

## Daily notes

Selecting a cell opens the daily note for that day. This uses the folder and date format of Obsidian's **Daily notes** core plugin, which must be on.

If the note doesn't exist, it's created from your daily note template. To stop this, turn off **Clicking a Cell Opens its Daily Note**.
