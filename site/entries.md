---
layout: default
title: Entries
description: The list of notes you changed, with manual corrections.
permalink: /entries/
---

# Entries

Entries list the notes you changed on a day, with the largest gain first. Each number is the change for that day, not the length of the note. Notes with no net change are left out.

Select a name to open the note. A deleted note stays in the list for the days you worked on it.

The sidebar shows today by default. To see another day, [use the heatmap as a date picker]({{ '/sidebar/#see-the-entries-for-another-day' | relative_url }}) or add an [entries block]({{ '/code-blocks/entries/' | relative_url }}).

## Add an entry by hand

{% include shot.html name="manual-entry" alt="The form for adding an entry" width=560 window=true %}

Use this for writing done somewhere else, or to correct a day.

1. Select the add icon in the entries header, or run the command **Add manual entry**.
2. Choose the note it belongs to. It must already exist in your vault.
3. Enter the word count. A negative number takes words away.
4. Leave the character count as it is to use five per word, or enter your own.
5. Pick the date and select **Save new entry**.

The number is added to what's already recorded for that note and day. The note itself doesn't change.

If you add words to a past day, run **Check writing goal from previous days** so that your [streak]({{ '/goals/' | relative_url }}) includes it.

## Delete an entry

Hover over an entry and select the trash icon. This removes the record for that day immediately and can't be undone. The note isn't touched.

To clear the whole day, run **Delete all entries for today**, which asks first.
