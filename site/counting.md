---
layout: default
title: How words are counted
description: What counts as a word, which files are tracked and which languages are supported.
permalink: /counting/
---

# How words are counted

Keep the Rhythm records **changes**. Write 300 words and delete 50, and the day shows 250.

## What's tracked

- **Markdown notes**, as you type.
- **Canvases**: the text of text cards. Notes embedded in a canvas count as themselves.
- **Changes from outside the editor**, such as other plugins or another app, while Obsidian is open.
- **New notes**: whatever they contain when created, including template and pasted text.

Text that existed before you installed the plugin isn't counted.

## What counts as a word

| Text | Words |
| --- | --- |
| `don't` | 1 |
| `mother-in-law` | 1 |
| `1,000` | 1 |
| A web or email address | 1 |
| `[label text](https://example.com)` | 2, the label only |
| `- [ ] buy milk` | 2, or 0 with **Don't count tasks** on |
| `%% hidden %% seen` | 2, or 1 with **Don't count comments** on |

Properties at the top of a note and text in code blocks are counted.

Obsidian's own word count follows different rules, so small differences are normal.

## Characters

For notes, the character count is the full length of the file, including spaces and Markdown symbols. The comment and task settings don't affect it.

## Languages

Words in a writing system that isn't enabled count as zero. Choose an option in **Enabled Languages**:

| Option | Covers |
| --- | --- |
| **Basic (Latin only)** | English, Spanish, Portuguese, French, German and others that use the Latin alphabet |
| **CJK Support** | Basic, plus Chinese, Japanese and Korean |
| **Full Unicode** | All of the above, plus Cyrillic, Greek, Arabic, Hebrew, Indic and Southeast Asian scripts |

In Chinese, Japanese and Korean, each character counts as one word.

## Deleted, renamed and excluded notes

- **Deleting** a note you've opened or edited today subtracts its words from today. Turn on **Ignore deleted files** to prevent this.
- **Renaming or moving** a note in Obsidian keeps its history.
- **Excluded** notes are never tracked. See [Excluded paths]({{ '/settings/#excluded-paths' | relative_url }}).
