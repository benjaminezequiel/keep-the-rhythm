import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import { TFile, type Editor, type MarkdownFileInfo } from "obsidian";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { state } from "../src/core/pluginState";
import { handleEditorChange, flushNow } from "../src/core/events";
import { invalidateAll } from "../src/core/activityTracker";
import { DEFAULT_SETTINGS, Unit } from "../src/defs/types";
import { sumTimeEntries } from "../src/utils/utils";
import type KeepTheRhythm from "../src/main";

interface FakePlugin {
	app: {
		vault: {
			adapter: { getResourcePath: (p: string) => string };
			read: (f: unknown) => Promise<string>;
			cachedRead: (f: unknown) => Promise<string>;
		};
		workspace: { getActiveFile: () => TFile };
	};
	data: {
		schema: string;
		settings: typeof DEFAULT_SETTINGS;
		stats: { dailyActivity: unknown[]; daysWithCompletedGoal: string[] };
	};
	updateCurrentStreak: () => Promise<void>;
	quietSave: () => Promise<void>;
}

function makeFile(path: string): TFile {
	const file = new TFile();
	file.path = path;
	file.name = path;
	file.basename = path.replace(".md", "");
	file.extension = "md";
	return file;
}

function makePlugin(contents: Record<string, string>): {
	plugin: FakePlugin;
	files: Record<string, TFile>;
} {
	const files: Record<string, TFile> = {};
	for (const path of Object.keys(contents)) files[path] = makeFile(path);
	const plugin: FakePlugin = {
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
		quietSave: async () => undefined,
	};
	state.setPlugin(plugin as unknown as KeepTheRhythm);
	return { plugin, files };
}

const editor = (content: string) =>
	({ getValue: () => content }) as unknown as Editor;
const infoFor = (file: TFile) => ({ file }) as unknown as MarkdownFileInfo;

describe("4.1 pending flushes are per-activity, not a single slot", () => {
	beforeEach(async () => {
		makePlugin({ "a.md": "one", "b.md": "one" });
		await initDatabase();
	});
	afterEach(async () => {
		invalidateAll();
		closeDB();
	});

	it("keystrokes in two files within one debounce window both reach the DB", async () => {
		const { plugin, files } = makePlugin({
			"a.md": "one two",
			"b.md": "one two",
		});
		const asPlugin = plugin as unknown as KeepTheRhythm;
		const date = state.today;

		// Baseline for both files (delta 0).
		await handleEditorChange(editor("one"), infoFor(files["a.md"]), asPlugin);
		await handleEditorChange(editor("one"), infoFor(files["b.md"]), asPlugin);
		await flushNow();

		// One real edit in each file, no flush in between.
		await handleEditorChange(editor("one two"), infoFor(files["a.md"]), asPlugin);
		await handleEditorChange(editor("one two"), infoFor(files["b.md"]), asPlugin);
		await flushNow();

		for (const path of ["a.md", "b.md"]) {
			const rows = await getDB()
				.dailyActivity.where("[date+filePath]")
				.equals([date, path])
				.toArray();
			expect(rows).toHaveLength(1);
			expect(sumTimeEntries(rows[0], Unit.WORD, true)).toBe(1);
		}
	});
});
