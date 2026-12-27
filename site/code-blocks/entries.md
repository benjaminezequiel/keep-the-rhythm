---
layout: default
title: Entries block
description: Options for the ktr-entries code block.
permalink: /code-blocks/entries/
---

# Entries block

`ktr-entries` lists the notes you edited on one day. Leave it empty for today, or add a date:

````markdown
```ktr-entries
2026-03-15
```
````

{% include shot.html name="block-entries" alt="A list of three notes and the words added to each" width=590 %}

The date must be in `YYYY-MM-DD` format. With a fixed date, the block always shows that day.

## In a daily note

Add this to your daily note template, and each note will list its own day:

````markdown
```ktr-entries
{% raw %}{{date:YYYY-MM-DD}}{% endraw %}
```
````

Obsidian replaces the placeholder when it creates the note.

## Filter by path

Add one or more filters, each on its own line. A note must match all of them.

````markdown
```ktr-entries
2026-03-15
filePath starts_with "projects/"
filePath excludes "archive"
```
````

| Filter | Keeps notes whose path |
| --- | --- |
| `filePath starts_with "text"` | begins with the text |
| `filePath includes "text"` | contains the text |
| `filePath excludes "text"` | doesn't contain the text |

These aren't the same as [heatmap filters]({{ '/code-blocks/filters/' | relative_url }}). Here you write `includes` rather than `contains`, and `AND`, `OR` and parentheses don't work.
