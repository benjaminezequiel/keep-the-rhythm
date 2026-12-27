---
layout: default
title: Filters
description: Limit a heatmap or entries block to certain notes.
permalink: /code-blocks/filters/
---

# Filters

A filter limits a [heatmap block]({{ '/code-blocks/heatmap/' | relative_url }}) to notes whose path matches. This page covers heatmaps. For entries, see [Filter by path]({{ '/code-blocks/entries/#filter-by-path' | relative_url }}).

Write the filter first, before any options:

````markdown
```ktr-heatmap
filePath starts_with "journal/"

OPTIONS
WEEKS 26
```
````

## Paths

`filePath` is the note's full path in your vault, including folders and the extension, such as `projects/novel/chapter-1.md`. It's case-sensitive.

End a folder name with `/`. Without it, `"journal"` also matches `journal-archive/old.md`.

## Conditions

| Condition | Matches when the path |
| --- | --- |
| `filePath starts_with "projects/"` | begins with the text |
| `filePath contains "draft"` | has the text anywhere |
| `filePath == "projects/novel.md"` | is exactly this |
| `filePath != "inbox.md"` | is anything else |

## Combine conditions

Use `AND`, `OR` and parentheses. Put `!` before parentheses to reverse a condition. Keep the whole filter in one expression.

Two folders:

```text
(filePath starts_with "journal/") OR (filePath starts_with "essays/")
```

One folder, without drafts:

```text
(filePath starts_with "essays/") AND !(filePath contains "draft")
```

## Limits

- **Folder names with "and" or "or":** in 1.0.1 these words are read as operators even inside quotes, so `"Research and notes/"` matches nothing. Use a part of the path without them, such as `filePath starts_with "Research "`.
- **Tags and properties** can't be used. Filters only see the path.
- **Moved notes** keep their history. After you rename or move a note in Obsidian, its past days match the new path.
