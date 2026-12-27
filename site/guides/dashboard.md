---
layout: default
title: Writing dashboard
description: Build a note that shows your writing habits at a glance.
permalink: /guides/dashboard/
---

# Build a writing dashboard

A dashboard is a note that brings your statistics together. Create a note called `Writing dashboard`, then paste this:

````markdown
## Now

```ktr-slots
CURRENT_DAY
CURRENT_WEEK
CURRENT_STREAK
```

## The last six months

```ktr-heatmap
OPTIONS
WEEKS 26
CENTER
```

## Pace

```ktr-slots
LAST_WEEK, WORD, AVG
LAST_MONTH, WORD, AVG
LAST_YEAR, WORD, AVG
```

## Today's notes

```ktr-entries
```
````

Switch to Reading view to see it:

{% include shot.html name="dashboard" alt="The finished dashboard" width=638 %}

The three averages show whether you're speeding up or slowing down: compare the last 7 days with the last 30 and the last year.

## Make it yours

- **Separate kinds of writing.** Add one heatmap per folder, each with its own [filter]({{ '/code-blocks/filters/' | relative_url }}).
- **Hide the dashboard's own words.** Add its path to [Excluded paths]({{ '/settings/#excluded-paths' | relative_url }}).
- **Keep it close.** Pin the tab, or drag it into the sidebar.
