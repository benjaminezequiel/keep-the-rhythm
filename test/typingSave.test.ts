import { describe, expect, it, beforeEach, afterEach, jest } from "@jest/globals";
import { TFile, type Editor, type MarkdownFileInfo } from "obsidian";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { state } from "../src/core/pluginState";
import { handleEditorChange, flushNow } from "../src/core/events";
import { invalidateAll } from "../src/core/activityTracker";
import { DEFAULT_SETTINGS, Unit } from "../src/defs/types";
import { sumTimeEntries } from "../src/utils/utils";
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

describe("3.1 typing alone schedules a data.json save", () => {
	const quietSave = jest.fn(() => undefined);
	const updateCurrentStreak = jest.fn(async () => undefined);

	beforeEach(async () => {
		quietSave.mockClear();
		updateCurrentStreak.mockClear();
		const file = makeFile("a.md");
		state.setPlugin({
			app: {
				vault: {
					adapter: { getResourcePath: () => "obsidian://vault" },
					read: async () => "",
					cachedRead: async () => "",
				},
				workspace: { getActiveFile: () => file },
			},
			data: {
				schema: "0.2",
				settings: { ...DEFAULT_SETTINGS },
				stats: { dailyActivity: [], daysWithCompletedGoal: [] },
			},
			updateCurrentStreak,
			quietSave,
		} as unknown as KeepTheRhythm);
		await initDatabase();
	});
	afterEach(async () => {
		invalidateAll();
		closeDB();
	});

	it("a keystroke flushed to the DB schedules a save, with no unload or settings change", async () => {
		const file = makeFile("a.md");
		const plugin = state.plugin;
		const date = state.today;

		// Baseline (delta 0), then a real edit, then the debounced DB flush.
		await handleEditorChange(editor("one"), infoFor(file), plugin);
		await handleEditorChange(editor("one two"), infoFor(file), plugin);
		await flushNow();

		const rows = await getDB()
			.dailyActivity.where("[date+filePath]")
			.equals([date, "a.md"])
			.toArray();
		expect(rows).toHaveLength(1);
		expect(sumTimeEntries(rows[0], Unit.WORD, true)).toBe(1);
		// saveDataToJSON reads dailyActivity from the DB, so scheduling must
		// happen after the flush above — typing alone must reach data.json.
		expect(quietSave).toHaveBeenCalled();
	});
});
