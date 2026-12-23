import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { state, EVENTS } from "../src/core/pluginState";
import {
	getCurrentCount,
	getTotalValueInDateRange,
	clearPastRangeCache,
} from "../src/db/queries";
import { DEFAULT_SETTINGS, Unit, TargetCount } from "../src/defs/types";
import { formatDate } from "../src/utils/dateUtils";

function daysAgo(n: number): string {
	const d = new Date();
	d.setDate(d.getDate() - n);
	return formatDate(d);
}

describe("2.1 past-date range totals are cached until REFRESH_EVERYTHING", () => {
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
		await getDB().dailyActivity.add({
			date: daysAgo(3),
			filePath: "a.md",
			wordCountStart: 0,
			charCountStart: 0,
			changes: [{ timeKey: "09:00", w: 10, c: 50 }],
		});
		await getDB().dailyActivity.add({
			date: state.today,
			filePath: "a.md",
			wordCountStart: 0,
			charCountStart: 0,
			changes: [{ timeKey: "09:00", w: 7, c: 35 }],
		});
	});
	afterEach(async () => {
		closeDB();
	});

	it("LAST_WEEK past part is cached; today is always fresh", async () => {
		// 10 (3 days ago) + 7 (today)
		expect(await getCurrentCount(Unit.WORD, TargetCount.LAST_WEEK)).toBe(17);
		await getDB().dailyActivity.add({
			date: daysAgo(2),
			filePath: "b.md",
			wordCountStart: 0,
			charCountStart: 0,
			changes: [{ timeKey: "09:00", w: 100, c: 500 }],
		});
		// Cached past part: still 10 + 7 (today), not 117.
		expect(await getCurrentCount(Unit.WORD, TargetCount.LAST_WEEK)).toBe(17);
		state.emit(EVENTS.REFRESH_EVERYTHING);
		await new Promise((r) => window.setTimeout(r, 0));
		// 10 + 100 (past) + 7 (today)
		expect(await getCurrentCount(Unit.WORD, TargetCount.LAST_WEEK)).toBe(117);
	});

	it("a scan invalidated mid-flight does not write its stale total into the cache", async () => {
		const start = daysAgo(5);
		const end = daysAgo(2);
		const pending = getTotalValueInDateRange(start, end, Unit.WORD);
		// Invalidate while the scan is in flight, then change the data.
		clearPastRangeCache();
		await getDB().dailyActivity.add({
			date: daysAgo(3),
			filePath: "late.md",
			wordCountStart: 0,
			charCountStart: 0,
			changes: [{ timeKey: "09:00", w: 1000, c: 5000 }],
		});
		// Let the first scan resolve so the retry (if any) starts after the
		// add has committed, then check the in-flight caller itself.
		await new Promise((r) => window.setTimeout(r, 0));
		// 10 (3 days ago, seeded) + 1000 (added after invalidation).
		expect(await pending).toBe(1010);
		expect(await getTotalValueInDateRange(start, end, Unit.WORD)).toBe(1010);
	});

	it("ranges including today (CURRENT_YEAR) are never cached", async () => {
		const before = await getCurrentCount(Unit.WORD, TargetCount.CURRENT_YEAR);
		await getDB()
			.dailyActivity.where("[date+filePath]")
			.equals([state.today, "a.md"])
			.modify((row) => {
				row.changes = [{ timeKey: "09:00", w: 107, c: 535 }];
			});
		const after = await getCurrentCount(Unit.WORD, TargetCount.CURRENT_YEAR);
		expect(after).toBe(before + 100);
	});
});
