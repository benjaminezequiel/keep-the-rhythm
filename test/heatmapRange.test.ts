import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import jsep from "jsep";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { state } from "../src/core/pluginState";
import { Unit } from "../src/defs/types";
import { fetchHeatmapActivities } from "../src/ui/components/Heatmap";

jsep.addBinaryOp("starts_with", 6);

describe("2.3 heatmap query: starts_with uses string date bounds", () => {
	beforeEach(async () => {
		state.setPlugin({
			app: {
				vault: { adapter: { getResourcePath: () => "obsidian://vault" } },
			},
			data: { settings: {}, stats: { dailyActivity: [] } },
		} as never);
		await initDatabase();
		const seed: Array<[string, string, number]> = [
			["notes/a.md", "2026-12-20", 10],
			["notes/b.md", "2026-12-21", 20],
			["other/c.md", "2026-12-20", 100],
			["notes/d.md", "2026-01-01", 1000], // outside range
		];
		for (const [filePath, date, w] of seed) {
			await getDB().dailyActivity.add({
				date,
				filePath,
				wordCountStart: 0,
				charCountStart: 0,
				changes: [{ timeKey: "09:00", w, c: w * 5 }],
			});
		}
	});
	afterEach(async () => {
		closeDB();
	});

	it("prefix query returns only matching files inside the date range", async () => {
		const query = jsep('filePath starts_with "/notes/"');
		const map = await fetchHeatmapActivities(
			query,
			"2026-12-01",
			"2026-12-31",
			Unit.WORD,
		);
		expect(map).toEqual({ "2026-12-20": 10, "2026-12-21": 20 });
	});

	it("no query returns every file inside the date range", async () => {
		const map = await fetchHeatmapActivities(
			undefined,
			"2026-12-01",
			"2026-12-31",
			Unit.WORD,
		);
		expect(map).toEqual({ "2026-12-20": 110, "2026-12-21": 20 });
	});
});
