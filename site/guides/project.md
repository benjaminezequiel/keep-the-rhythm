---
layout: default
title: Track a project
description: Follow your progress on a book, thesis or any other folder of notes.
permalink: /guides/project/
---

# Track a single project

This guide sets up a progress page for a book, thesis or blog. It assumes the project's notes are in one folder, here `projects/novel/`.

## 1. Show the project's heatmap

In the project's main note, add a heatmap that starts when you did:

````markdown
```ktr-heatmap
filePath starts_with "projects/novel/"

OPTIONS
START_DATE 2026-01-01T00:00
WEEKS 53
COLORING_MODE stops
STOPS 100, 300, 600
```
````

Set the [thresholds]({{ '/heatmap/#thresholds' | relative_url }}) to suit the project rather than your whole vault. Here, 600 words in a day gets the strongest color.

## 2. List today's work

````markdown
```ktr-entries
filePath starts_with "projects/novel/"
```
````

## 3. Leave out what isn't draft text

If research lives in the same folder, exclude it from the heatmap:

```text
(filePath starts_with "projects/novel/") AND !(filePath contains "/research/")
```

In the entries block, add this on its own line instead:

```text
filePath excludes "/research/"
```

## 4. Add earlier or offline work

To include words you wrote before using the plugin or away from Obsidian, [add an entry by hand]({{ '/entries/#add-an-entry-by-hand' | relative_url }}) for the right note and date.

Slots can't be filtered, so there's no total for a single folder yet.
