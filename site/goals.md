---
layout: default
title: Goals and streaks
description: Set a daily word goal and keep a streak.
permalink: /goals/
---

# Goals and streaks

## Daily goal

Set **Writing Goal** under **Settings → Keep the Rhythm → General**. The default is 500. The goal is always in words, even if your preferred unit is characters.

A day counts once the words you added, minus those you deleted, reach the goal. If you later delete enough to drop below it on the same day, the day stops counting until you're back over.

## Streak

Your streak is the number of days in a row that met the goal. Today doesn't break it while the day is still going: the streak includes today once you reach the goal, and otherwise counts up to yesterday.

To show it, set a [slot]({{ '/slots/' | relative_url }}) to **Streak**, or add `CURRENT_STREAK` to a [slots block]({{ '/code-blocks/slots/' | relative_url }}).

## When you change the goal

- **Lower goal:** past days that now qualify are added the next time Obsidian starts. To add them immediately, run **Check writing goal from previous days**.
- **Higher goal:** past days you already completed are kept.

## Writing past midnight

If you often write late, set **Day starts at hour** to a value such as `4`. Anything written before 4:00 then counts toward the previous day.
