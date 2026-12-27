---
layout: default
title: Contributing
description: Report bugs, suggest features, or help with the code and documentation.
permalink: /contributing/
---

# Contributing

Keep the Rhythm is open source under the MIT license. The code is [on GitHub](https://github.com/benjaminezequiel/keep-the-rhythm).

## Report a bug

First [search the existing issues](https://github.com/benjaminezequiel/keep-the-rhythm/issues). If yours is new, open one and include:

- what you did, what you expected, and what happened
- your Keep the Rhythm and Obsidian versions
- your device and operating system
- the full code block, if one is involved
- any red text in the developer console, which opens with <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>I</kbd>, or <kbd>Cmd</kbd> + <kbd>Option</kbd> + <kbd>I</kbd> on macOS

`data.json` contains the paths of your notes, so check it before you share it.

## Suggest a feature

[Open an issue](https://github.com/benjaminezequiel/keep-the-rhythm/issues/new) and describe what you're trying to do.

## Work on the code

You need Node.js and a vault for testing.

```bash
git clone https://github.com/benjaminezequiel/keep-the-rhythm
cd keep-the-rhythm
npm install
npm run dev
```

Clone it into your test vault's `.obsidian/plugins` folder. `npm run dev` rebuilds when you save. Before you open a pull request, run:

```bash
npm run build && npm test && npm run lint
```

`AGENTS.md` and `docs/atlas/` in the repository describe the architecture.

## Improve these docs

The pages are Markdown files in the repository's `site` folder.

## Support the plugin

You can [buy the author a coffee](https://www.buymeacoffee.com/ezben).
