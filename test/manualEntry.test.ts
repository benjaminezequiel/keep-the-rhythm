import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import { TFile } from "obsidian";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { state } from "../src/core/pluginState";
import { addDeltaToActivity } from "../src/db/queries";
import { handleEditorChange, flushNow } from "../src/core/events";
import {
	invalidateAll,
	resolveActivity,
} from "../src/core/activityTracker";
import { DEFAULT_SETTINGS, Unit } from "../src/defs/types";
import { sumTimeEntries } from "../src/utils/utils";
import type KeepTheRhythm from "../src/main";
import type { Editor, MarkdownFileInfo } from "obsidian";

interface FakeVault {
	read: (file: unknown) => Promise<string>;
	cachedRead: (file: unknown) => Promise<string>;
	adapter: { getResourcePath: (p: string) => string };
}

interface FakePlugin {
	app: {
		vault: FakeVault;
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
	file.name = "note.md";
	file.basename = "note";
	file.extension = "md";
	return file;
}

function makePlugin(content: string): { plugin: FakePlugin; file: TFile } {
	const file = makeFile("note.md");
	const plugin: FakePlugin = {
		app: {
			vault: {
				adapter: { getResourcePath: () => "obsidian://vault" },
				read: async () => content,
				cachedRead: async () => content,
			},
			workspace: { getActiveFile: () => file },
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
	return { plugin, file };
}

function editorReturning(content: string): Editor {
	return { getValue: () => content } as unknown as Editor;
}

function infoFor(file: TFile): MarkdownFileInfo {
	return { file } as unknown as MarkdownFileInfo;
}

describe("1.2 manual entries survive the next keystroke", () => {
	beforeEach(async () => {
		makePlugin("word word");
		await initDatabase();
	});

	afterEach(async () => {
		invalidateAll();
		closeDB();
	});

	it("a +300 manual delta in the same 5-minute slot is not overwritten by a keystroke", async () => {
		const content = Array(10).fill("word").join(" ");
		const { plugin, file } = makePlugin(content);
		const date = state.today;
		const asPlugin = plugin as unknown as KeepTheRhythm;

		// First keystroke seeds the tracker cache (baseline, delta 0).
		await handleEditorChange(editorReturning(content), infoFor(file), asPlugin);
		await flushNow();

		// Manual +300 for the same file/date. No invalidation:
		// addDeltaToActivity itself must keep the tracker cache in sync (1.2).
		const target = await resolveActivity(file);
		await addDeltaToActivity(target, 300, 1500);

		// One more keystroke: content grows by 1 word.
		const content2 = content + " extra";
		plugin.app.vault.read = async () => content2;
		await handleEditorChange(editorReturning(content2), infoFor(file), asPlugin);
		await flushNow();

		const rows = await getDB()
			.dailyActivity.where("[date+filePath]")
			.equals([date, "note.md"])
			.toArray();
		expect(rows).toHaveLength(1);
		expect(sumTimeEntries(rows[0], Unit.WORD, true)).toBe(301);
	});
});
