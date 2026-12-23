import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { state } from "../src/core/pluginState";
import { DEFAULT_SETTINGS } from "../src/defs/types";

describe("initDatabase on re-onload", () => {
	beforeEach(async () => {
		state.setPlugin({
			app: {
				vault: { adapter: { getResourcePath: () => "obsidian://vault" } },
			},
			data: {
				settings: { ...DEFAULT_SETTINGS },
				stats: { dailyActivity: [] },
			},
		} as never);
		await initDatabase();
	});
	afterEach(async () => {
		closeDB();
	});

	it("clears stale rows even when the previous unload never closed the DB", async () => {
		await getDB().dailyActivity.add({
			date: "2026-12-20",
			filePath: "stale.md",
			wordCountStart: 0,
			charCountStart: 0,
			changes: [{ timeKey: "09:00", w: 42, c: 210 }],
		});
		// Second onload without closeDB() in between.
		await initDatabase();
		expect(await getDB().dailyActivity.count()).toBe(0);
	});
});
