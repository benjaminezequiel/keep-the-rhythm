import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import { TFile } from "obsidian";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { state } from "../src/core/pluginState";
import {
	resolveActivity,
	invalidateAll,
} from "../src/core/activityTracker";
import { addDeltaToActivity } from "../src/db/queries";
import { DEFAULT_SETTINGS } from "../src/defs/types";
import { getCurrentTimeKey } from "../src/utils/dateUtils";

function makeFile(path: string): TFile {
	const file = new TFile();
	file.path = path;
	file.name = path;
	file.basename = path.replace(".md", "");
	file.extension = "md";
	return file;
}

describe("manual delta during an in-flight resolveActivity", () => {
	beforeEach(async () => {
		state.setPlugin({
			app: {
				vault: {
					adapter: { getResourcePath: () => "obsidian://vault" },
					read: async () => "one",
					cachedRead: async () => "one",
				},
				workspace: { getActiveFile: () => makeFile("a.md") },
			},
			data: {
				schema: "0.2",
				settings: { ...DEFAULT_SETTINGS },
				stats: { dailyActivity: [], daysWithCompletedGoal: [] },
			},
			updateCurrentStreak: async () => undefined,
			quietSave: () => undefined,
		} as never);
		await initDatabase();
	});
	afterEach(async () => {
		invalidateAll();
		closeDB();
	});

	it("a manual delta applied while resolveActivity is reading is not overwritten by the stale snapshot", async () => {
		const file = makeFile("a.md");
		const date = state.today;
		const timeKey = getCurrentTimeKey();

		// Gate vault.read so resolveActivity stays in flight while the
		// manual delta lands in the DB.
		let releaseRead!: () => void;
		let gated = true;
		state.plugin.app.vault.read = async () => {
			if (!gated) return "one";
			return new Promise<string>((resolve) => {
				releaseRead = () => {
					gated = false;
					resolve("one");
				};
			});
		};

		const pending = resolveActivity(file);

		// Row appears (as ManualEntry's getExistingOrCreateNewEntry would
		// create it) and the manual +300 delta is applied to the DB.
		await getDB().dailyActivity.add({
			date,
			filePath: "a.md",
			wordCountStart: 1,
			charCountStart: 3,
			changes: [{ timeKey, w: 1, c: 5 }],
		});
		await addDeltaToActivity(
			{ date, filePath: "a.md", wordCountStart: 1, charCountStart: 3, changes: [] },
			300,
			1500,
		);

		releaseRead();
		const activity = await pending;
		const dbRow = (
			await getDB()
				.dailyActivity.where("[date+filePath]")
				.equals([date, "a.md"])
				.toArray()
		)[0];
		expect(dbRow.changes.reduce((s, e) => s + e.w, 0)).toBe(301);
		expect(dbRow.changes.reduce((s, e) => s + e.c, 0)).toBe(1505);

		// The cached row (what the next keystroke's flush writes) must
		// match the DB, not the stale pre-delta snapshot.
		expect(activity.changes).toEqual(dbRow.changes);
		const cached = await resolveActivity(file);
		expect(cached.changes).toEqual(dbRow.changes);
	});
});
