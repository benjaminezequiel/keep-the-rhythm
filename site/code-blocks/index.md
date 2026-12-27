---
layout: default
title: Using code blocks
description: Add heatmaps, statistics and entries to your notes.
permalink: /code-blocks/
---

# Using code blocks

Code blocks put Keep the Rhythm's widgets inside a note. They update as you write.

| Block | What it shows |
| --- | --- |
| [`ktr-heatmap`]({{ '/code-blocks/heatmap/' | relative_url }}) | A heatmap with its own filter, range and look |
| [`ktr-slots`]({{ '/code-blocks/slots/' | relative_url }}) | A row of statistics |
| [`ktr-entries`]({{ '/code-blocks/entries/' | relative_url }}) | The notes edited on a day |

## Add a block

Type three backticks and the block's name, add your options, and close with three more backticks:

````markdown
```ktr-slots
CURRENT_DAY
CURRENT_STREAK
```
````

You can also run one of the **Insert KTR … code block** commands and edit the sample. The widget appears in Reading view, and in Live Preview when the cursor is outside the block.

An empty `ktr-heatmap` or `ktr-entries` block works too. The heatmap uses your settings, and the entries show today. A `ktr-slots` block needs at least one line.

## Rules for all blocks

- **Keywords are case-sensitive.** Write `CURRENT_DAY`, not `current_day`.
- **Put each option on its own line.**
- **Don't add comments.** Text after an option, such as `WEEKS 24 // half a year`, stops that option from working.

Blocks don't show error messages. If one is blank or ignores an option, see [Troubleshooting]({{ '/faq/#a-code-block-is-blank-or-ignores-an-option' | relative_url }}).

<span id="heatmap-ktr-heatmap"></span><span id="data-slots-ktr-slots"></span><span id="daily-entries-ktr-entries"></span>
