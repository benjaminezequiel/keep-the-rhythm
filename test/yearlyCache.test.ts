import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import { appendFileSync } from "node:fs";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { state, EVENTS } from "../src/core/pluginState";
import { getCurrentCount, clearPastRangeCache } from "../src/db/queries";
import { DEFAULT_SETTINGS, Unit, TargetCount } from "../src/defs/types";
import { formatDate, getStartOfYear } from "../src/utils/dateUtils";

function daysAgo(n: number): string {
	const d = new Date();
	d.setDate(d.getDate() - n);
	return formatDate(d);
}

describe("3.6 CURRENT_YEAR cache: first vs repeated calls", () => {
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
		clearPastRangeCache();
		const rows: Array<Record<string, unknown>> = [];
		for (let d = 1; d <= 364; d++) {
			rows.push({
				date: daysAgo(d),
				filePath: "history.md",
				wordCountStart: 0,
				charCountStart: 0,
				changes: [{ timeKey: "09:00", w: 10, c: 50 }],
			});
		}
		await getDB().dailyActivity.bulkAdd(rows as never);
		await getDB().dailyActivity.add({
			date: state.today,
			filePath: "today.md",
			wordCountStart: 0,
			charCountStart: 0,
			changes: [{ timeKey: "09:00", w: 7, c: 35 }],
		});
	});
	afterEach(async () => {
		closeDB();
	});

	it("first call scans the past; repeated calls hit the cache and still see today", async () => {
		const firstStart = performance.now();
		const first = await getCurrentCount(Unit.WORD, TargetCount.CURRENT_YEAR);
		const firstMs = performance.now() - firstStart;
		const yearStart = formatDate(getStartOfYear(new Date()));
		const pastDaysInYear = Array.from({ length: 364 }, (_, i) => daysAgo(i + 1)).filter(
			(d) => d >= yearStart,
		).length;
		expect(first).toBe(pastDaysInYear * 10 + 7);

		const repeatedStart = performance.now();
		for (let i = 0; i < 10; i++) {
			expect(await getCurrentCount(Unit.WORD, TargetCount.CURRENT_YEAR)).toBe(first);
		}
		const repeatedMs = (performance.now() - repeatedStart) / 10;

		// Cache-hit proof: a new past row is invisible until REFRESH_EVERYTHING,
		// while a today change is visible immediately.
		await getDB().dailyActivity.add({
			date: daysAgo(1),
			filePath: "past-new.md",
			wordCountStart: 0,
			charCountStart: 0,
			changes: [{ timeKey: "09:00", w: 1000, c: 5000 }],
		});
		expect(await getCurrentCount(Unit.WORD, TargetCount.CURRENT_YEAR)).toBe(first);
		await getDB()
			.dailyActivity.where("[date+filePath]")
			.equals([state.today, "today.md"])
			.modify((row) => {
				row.changes = [{ timeKey: "09:00", w: 17, c: 85 }];
			});
		expect(await getCurrentCount(Unit.WORD, TargetCount.CURRENT_YEAR)).toBe(first + 10);
		state.emit(EVENTS.REFRESH_EVERYTHING);
		await new Promise((r) => window.setTimeout(r, 0));
		expect(await getCurrentCount(Unit.WORD, TargetCount.CURRENT_YEAR)).toBe(
			first + 10 + 1000,
		);

		appendFileSync(
			"test/benchmark-results.txt",
			`CURRENT_YEAR first ${firstMs.toFixed(2)} ms, repeated ${repeatedMs.toFixed(2)} ms/call\n`,
		);
	});
});
