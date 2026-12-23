import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { state } from "../src/core/pluginState";

describe("2.3 starts_with uses string date bounds on [filePath+date]", () => {
	beforeEach(async () => {
		state.setPlugin({
			app: {
				vault: { adapter: { getResourcePath: () => "obsidian://vault" } },
			},
			data: { settings: {}, stats: { dailyActivity: [] } },
		} as never);
		await initDatabase();
		const seed = [
			["notes/a.md", "2026-12-20"],
			["notes/b.md", "2026-12-21"],
			["other/c.md", "2026-12-20"],
			["notes/d.md", "2026-01-01"], // outside range
		] as const;
		for (const [filePath, date] of seed) {
			await getDB().dailyActivity.add({
				date,
				filePath,
				wordCountStart: 0,
				charCountStart: 0,
				changes: [],
			});
		}
	});
	afterEach(async () => {
		closeDB();
	});

	it("prefix between + string date filter filters both prefix and range", async () => {
		const value = "notes/";
		const rows = await getDB()
			.dailyActivity.where("filePath")
			.between(value, value + "\uffff", true, true)
			.filter(
				(entry) => entry.date >= "2026-12-01" && entry.date <= "2026-12-31",
			)
			.toArray();
		expect(rows.map((r) => r.filePath).sort()).toEqual([
			"notes/a.md",
			"notes/b.md",
		]);
	});
});
