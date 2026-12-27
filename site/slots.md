---
layout: default
title: Slots
description: Every statistic you can show, and how each is calculated.
permalink: /slots/
---

# Slots

A slot shows one statistic. The sidebar holds up to 10, and the [`ktr-slots` block]({{ '/code-blocks/slots/' | relative_url }}) puts them in a note.

{% include shot.html name="block-slots" alt="Slots for today, this week, this month and the current streak" width=590 %}

## Edit slots in the sidebar

- **Change** a slot: hover over it, then select its settings icon. The menu below opens.
- **Add** one: select **+ ADD NEW SLOT**. It starts as **This File**.
- **Reorder** them: drag a slot to its new place.
- **Remove** one: hover over it, then select the **×**.

{% include shot.html name="slot-menu" alt="The slot menu, with a list of statistics, then unit and calculation" width=200 %}

## Available statistics

| Label | Name in code blocks | What it shows | Average |
| --- | --- | --- | --- |
| This File | `CURRENT_FILE` | The full length of the open Markdown note | No |
| Streak | `CURRENT_STREAK` | Days in a row that met your [goal]({{ '/goals/' | relative_url }}) | No |
| Today | `CURRENT_DAY` | Written today | No |
| This Week | `CURRENT_WEEK` | Since the start of the week | Yes |
| This Month | `CURRENT_MONTH` | Since the 1st | Yes |
| This Year | `CURRENT_YEAR` | Since January 1 | Yes |
| Last 24 Hours | `LAST_DAY` | The past 24 hours | No |
| Last 7 Days | `LAST_WEEK` | Today and the 7 days before it | Yes |
| Last 30 Days | `LAST_MONTH` | Today and the 30 days before it | Yes |
| Last Year | `LAST_YEAR` | Today and the 365 days before it | Yes |
| Vault | `WHOLE_VAULT` | The full length of every note and canvas | No |

**This File** and **Vault** measure all the text that exists. The others measure what you added, minus what you deleted, so a day of heavy editing can be negative.

## Total or daily average

Where an average is available, choose **Daily average** in the slot's settings. It divides by every day in the period, including the days you didn't write. **This Week**, **This Month** and **This Year** divide by the days so far.

## Extra details

- **Today**, in words, has a progress bar for your daily goal.
- **This Week** has a bar with seven parts, one for each day from Monday to Sunday. A green part is a day you met the goal.
- **Vault** reads every note the first time, so it can take a moment in a large vault. After that, it's updated as you type.

> **Start of the week:** weeks start on Sunday, and there isn't a setting for this in 1.0.1. The seven-part bar always runs from Monday to Sunday.
