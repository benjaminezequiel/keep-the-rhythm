---
layout: default
title: Slots block
description: Options for the ktr-slots code block.
permalink: /code-blocks/slots/
---

# Slots block

`ktr-slots` shows statistics in a note. Each line is one [slot]({{ '/slots/' | relative_url }}):

````markdown
```ktr-slots
CURRENT_DAY
CURRENT_WEEK, CHAR
CURRENT_MONTH, WORD, AVG
CURRENT_STREAK
```
````

{% include shot.html name="block-slots" alt="The slots made by this block" width=590 %}

## Format

```text
NAME, UNIT, CALCULATION
```

| Part | Values | If left out |
| --- | --- | --- |
| Name | Any name from the list below | Required |
| Unit | `WORD` or `CHAR` | Your **Preferred Unit** |
| Calculation | `TOTAL` or `AVG` (daily average) | `TOTAL` |

The order matters, so **an average needs a unit too**: write `CURRENT_MONTH, WORD, AVG`, not `CURRENT_MONTH, AVG`.

> **Use the singular.** `WORDS` and `CHARS` aren't recognized in 1.0.1, and the slot falls back to your preferred unit. The sample from the insert command uses the plural, so change it if you need a specific unit.

## Names

| Name | What it shows | `AVG` |
| --- | --- | --- |
| `CURRENT_FILE` | Length of the open note | No |
| `CURRENT_STREAK` | Days in a row that met your goal | No |
| `CURRENT_DAY` | Today | No |
| `CURRENT_WEEK` | Since the start of the week | Yes |
| `CURRENT_MONTH` | Since the 1st | Yes |
| `CURRENT_YEAR` | Since January 1 | Yes |
| `LAST_DAY` | Past 24 hours | No |
| `LAST_WEEK` | Today and the 7 days before it | Yes |
| `LAST_MONTH` | Today and the 30 days before it | Yes |
| `LAST_YEAR` | Today and the 365 days before it | Yes |
| `WHOLE_VAULT` | Length of every note and canvas | No |

If any line has an unknown name, the whole block is blank.

Slots always cover your whole vault. [Filters]({{ '/code-blocks/filters/' | relative_url }}) work only in heatmap and entries blocks.
