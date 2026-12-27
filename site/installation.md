---
layout: default
title: Installation
description: Install Keep the Rhythm from Obsidian's community plugins, or by hand.
permalink: /installation/
---

# Installation

Keep the Rhythm needs Obsidian 1.13.0 or later. It works on desktop and mobile.

## From community plugins

1. Open **Settings → Community plugins**. If you're asked, turn community plugins on.
2. Select **Browse** and search for **Keep the Rhythm**.
3. Select **Install**, then **Enable**.

You can also [open the plugin's page in Obsidian](obsidian://show-plugin?id=keep-the-rhythm).

## By hand

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/benjaminezequiel/keep-the-rhythm/releases/latest).
2. In your vault, create the folder `.obsidian/plugins/keep-the-rhythm` and put the three files in it. The `.obsidian` folder is hidden by default on most systems.
3. Restart Obsidian.
4. Open **Settings → Community plugins** and turn on **Keep the Rhythm**.

## Updating

Select **Check for updates** in **Settings → Community plugins**. If you installed by hand, replace the three files. Leave `data.json` where it is, because it holds your history.

## Uninstalling

Uninstalling removes the plugin's folder, including your history. If you might come back, first copy `data.json` or a [backup]({{ '/data/#backups' | relative_url }}) somewhere safe.
