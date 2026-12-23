import { describe, expect, it, beforeEach, afterEach, jest } from "@jest/globals";
import { TFile, type Editor, type MarkdownFileInfo } from "obsidian";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { state } from "../src/core/pluginState";
import {
	handleEditorChange,
	flushNow,
	handleFileRename,
	handleFileDelete,
} from "../src/core/events";
import { invalidateAll } from "../src/core/activityTracker";
import { DEFAULT_SETTINGS, Unit } from "../src/defs/types";
import { sumTimeEntries } from "../src/utils/utils";
import { formatDate } from "../src/utils/dateUtils";
import type KeepTheRhythm from "../src/main";

function makeFile(path: string): TFile {
	const file = new TFile();
	file.path = path;
	file.name = path;
	file.basename = path.replace(".md", "");
	file.extension = "md";
	return file;
}

const editor = (content: string) =>
	({ getValue: () => content }) as unknown as Editor;
const infoFor = (file: TFile) => ({ file }) as unknown as MarkdownFileInfo;

function makePlugin(contents: Record<string, string>) {
	const files: Record<string, TFile> = {};
	for (const path of Object.keys(contents)) files[path] = makeFile(path);
	state.setPlugin({
		app: {
			vault: {
				adapter: { getResourcePath: () => "obsidian://vault" },
				read: async (f: unknown) =>
					f instanceof TFile ? (contents[f.path] ?? "") : "",
				cachedRead: async (f: unknown) =>
					f instanceof TFile ? (contents[f.path] ?? "") : "",
			},
			workspace: { getActiveFile: () => files["a.md"] },
		},
		data: {
			schema: "0.2",
			settings: { ...DEFAULT_SETTINGS },
			stats: { dailyActivity: [], daysWithCompletedGoal: [] },
		},
		updateCurrentStreak: async () => undefined,
		quietSave: () => undefined,
	} as unknown as KeepTheRhythm);
	return { files };
}

async function rowsFor(date: string, path: string) {
	return getDB()
		.dailyActivity.where("[date+filePath]")
		.equals([date, path])
		.toArray();
}

describe("3.8 fast file switching with pending flushes", () => {
	beforeEach(async () => {
		makePlugin({ "a.md": "one", "b.md": "one", "c.md": "one" });
		await initDatabase();
	});
	afterEach(async () => {
		invalidateAll();
		closeDB();
		jest.useRealTimers();
		// The midnight test advances the stubbed Date; restore the real
		// today so later tests capture the right date.
		state.setToday();
	});

	it("three files edited within one debounce window all reach the DB exactly once", async () => {
		const { files } = makePlugin({ "a.md": "one", "b.md": "one", "c.md": "one" });
		const plugin = state.plugin;
		const date = state.today;
		for (const f of [files["a.md"], files["b.md"], files["c.md"]]) {
			await handleEditorChange(editor("one"), infoFor(f), plugin);
		}
		await flushNow();
		for (const f of [files["a.md"], files["b.md"], files["c.md"]]) {
			await handleEditorChange(editor("one two"), infoFor(f), plugin);
		}
		await flushNow();
		for (const path of ["a.md", "b.md", "c.md"]) {
			const rows = await rowsFor(date, path);
			expect(rows).toHaveLength(1);
			expect(sumTimeEntries(rows[0], Unit.WORD, true)).toBe(1);
		}
	});

	it("rename while a flush is pending moves the pending delta to the new path", async () => {
		const { files } = makePlugin({ "a.md": "one" });
		const plugin = state.plugin;
		const date = state.today;
		await handleEditorChange(editor("one"), infoFor(files["a.md"]), plugin);
		await flushNow();
		await handleEditorChange(editor("one two"), infoFor(files["a.md"]), plugin);
		// Rename before the 100ms debounce fires.
		const renamed = makeFile("b.md");
		await handleFileRename(renamed, "a.md");
		await flushNow();
		expect(await rowsFor(date, "a.md")).toEqual([]);
		const rows = await rowsFor(date, "b.md");
		expect(rows).toHaveLength(1);
		expect(sumTimeEntries(rows[0], Unit.WORD, true)).toBe(1);
		// A post-rename edit must be measured against the renamed file's
		// last counts (2 words), not seeded from the editor content —
		// otherwise the delta is 0 and the word is lost.
		await handleEditorChange(editor("one two three"), infoFor(renamed), plugin);
		await flushNow();
		const after = await rowsFor(date, "b.md");
		expect(after).toHaveLength(1);
		expect(sumTimeEntries(after[0], Unit.WORD, true)).toBe(2);
	});

	it("delete while a flush is pending keeps the pending delta, then applies the removal", async () => {
		const { files } = makePlugin({ "a.md": "one" });
		const plugin = state.plugin;
		const date = state.today;
		await handleEditorChange(editor("one"), infoFor(files["a.md"]), plugin);
		await flushNow();
		await handleEditorChange(editor("one two"), infoFor(files["a.md"]), plugin);
		await handleFileDelete(files["a.md"]);
		// A stray later flush must not clobber the delete entry with the pending +1.
		await flushNow();
		const rows = await rowsFor(date, "a.md");
		expect(rows).toHaveLength(1);
		expect(sumTimeEntries(rows[0], Unit.WORD, true)).toBe(-1);
		// Recreate the file with one word and type nothing new: the stale
		// lastCounts (2 words) must be gone, or this writes a phantom -1.
		await handleEditorChange(editor("one"), infoFor(files["a.md"]), plugin);
		await flushNow();
		const recreated = await rowsFor(date, "a.md");
		expect(recreated).toHaveLength(1);
		expect(sumTimeEntries(recreated[0], Unit.WORD, true)).toBe(-1);
	});

	it("unload flushes a pending delta before the debounce fires", async () => {
		const { files } = makePlugin({ "a.md": "one" });
		await handleEditorChange(editor("one"), infoFor(files["a.md"]), state.plugin);
		await handleEditorChange(editor("one two"), infoFor(files["a.md"]), state.plugin);

		const { default: KeepTheRhythm } = await import("../src/main");
		const plugin = new KeepTheRhythm(state.plugin.app, {} as never);
		plugin.data = {
			schema: "0.2",
			settings: { ...DEFAULT_SETTINGS, backupConfig: { enabled: false, maxNumberOfBackups: 5, folderPath: ".keep-the-rhythm" } },
			stats: { dailyActivity: [], daysWithCompletedGoal: [] },
		};
		state.setPlugin(plugin);
		await (
			plugin as unknown as { cleanupOnUnload: () => Promise<void> }
		).cleanupOnUnload();
		// cleanupOnUnload flushes the DB, then the writer saves
		// data.json from the DB before closeDB() — so the saved stats
		// must already contain the pending +1. Without the flushNow
		// await, this would be empty.
		const saved = plugin.data.stats?.dailyActivity ?? [];
		expect(saved).toHaveLength(1);
		expect(sumTimeEntries(saved[0], Unit.WORD, true)).toBe(1);
	});

	it("midnight rollover while a flush is pending keeps each day's delta on its own date", async () => {
		const { files } = makePlugin({ "a.md": "one" });
		const plugin = state.plugin;
		// Stub Date (not timers, which Dexie needs) so the first edits land
		// on day 1 and the next keystroke rolls over, as at midnight.
		const RealDate = globalThis.Date;
		let fixed = new RealDate();
		fixed.setHours(23, 59, 0, 0);
		const day1 = formatDate(fixed);
		class StubDate extends RealDate {
			constructor(...args: [number] | []) {
				if (args.length) {
					super(args[0]);
				} else {
					super(fixed.getTime());
				}
			}
			static now() {
				return fixed.getTime();
			}
		}
		globalThis.Date = StubDate as DateConstructor;
		let day2 = "";
		try {
			await handleEditorChange(editor("one"), infoFor(files["a.md"]), plugin);
			await handleEditorChange(editor("one two"), infoFor(files["a.md"]), plugin);
			fixed.setDate(fixed.getDate() + 1);
			fixed.setHours(0, 1, 0, 0);
			day2 = formatDate(fixed);
			await handleEditorChange(editor("one"), infoFor(files["a.md"]), plugin);
			await handleEditorChange(editor("one two"), infoFor(files["a.md"]), plugin);
		} finally {
			globalThis.Date = RealDate;
		}
		await flushNow();
		const rows1 = await rowsFor(day1, "a.md");
		const rows2 = await rowsFor(day2, "a.md");
		expect(rows1).toHaveLength(1);
		expect(sumTimeEntries(rows1[0], Unit.WORD, true)).toBe(1);
		expect(rows2).toHaveLength(1);
		expect(sumTimeEntries(rows2[0], Unit.WORD, true)).toBe(1);
	});
});
