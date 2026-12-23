# Release notes — next update after 0.2.16

## What is new

- **Choose when the day starts.** Set an hour in Settings. Writing
  before that hour counts for the previous day. (#109)
- **Skip files and folders.** Add patterns in Settings. The plugin
  will not count those files. This also works for whole-vault totals.
  (#103, #122, #31)
- **Filter the list by a heatmap day.** Turn on "Filter entries by
  heatmap day" in the sidebar. Then click a day in the heatmap to
  see that day's entries. This works on mobile too. (#37, #111, #17)
- **Changes outside Obsidian now count.** Edits made in another
  editor, and files added from outside Obsidian, are counted.
  (#73, #80, #66)
- **Entries blocks support `starts_with`.** You can now filter an
  entries block by folder. (#60)

## What is fixed

- The heatmap showed the wrong weekday for some weeks. It now
  follows your first-day-of-week setting. (#127, #52)
- Clicking a heatmap day created a note without its template. The
  note now uses your Daily Notes template. (#123)
- Syncing could count the same writing twice, or lose a day. Sync
  now merges counts more carefully. (#54)
- Typing could be lost if you quit Obsidian right away. Your
  writing is now saved before Obsidian closes. (#54)
- The sidebar could disappear after typing. This is fixed. (#54)
- The heatmap code block now has full documentation in the README.
  (#125)

## What did not change

- Your saved data keeps the same format. No action is needed.
- No new settings pages were added. The new options live in the
  existing Settings tab.

## Still not done

- Support for Obsidian Git. Git cannot track word counts well, so
  this will not be added.
- Counting words in Canvas files.
- A graph view.
- Drag and drop to reorder slots.
- A setting to delete old data.
