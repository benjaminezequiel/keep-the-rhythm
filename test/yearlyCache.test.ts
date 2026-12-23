import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { state, EVENTS } from "../src/core/pluginState";
import {
	getCurrentCount,
	getTotalValueInDateRange,
	clearPastRangeCache,
} from "../src/db/queries";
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
		const first = await getCurrentCount(Unit.WORD, TargetCount.CURRENT_YEAR);
		const yearStart = formatDate(getStartOfYear(new Date()));
		const pastDaysInYear = Array.from({ length: 364 }, (_, i) => daysAgo(i + 1)).filter(
			(d) => d >= yearStart,
		).length;
		expect(first).toBe(pastDaysInYear * 10 + 7);

		// Repeated calls return the same total (past part cached); timing
		// numbers are recorded in NOTES.md, not asserted here, since a
		// wall-clock comparison on a small scan flakes under load.
		for (let i = 0; i < 10; i++) {
			expect(await getCurrentCount(Unit.WORD, TargetCount.CURRENT_YEAR)).toBe(first);
		}

		// Cache-hit proof: a new past row is invisible until REFRESH_EVERYTHING,
		// while a today change (asserted below) is visible immediately.
		// Use a date that is guaranteed to be in the current year and before
		// today (on Jan 1 yesterday is last year, so fall back to the year
		// start; on Jan 1 itself there is no such date and only the
		// today-freshness assertion below can run).
		const pastDate =
			daysAgo(1) >= yearStart
				? daysAgo(1)
				: yearStart < state.today
					? yearStart
					: null;
		if (pastDate) {
			await getDB().dailyActivity.add({
				date: pastDate,
				filePath: "past-new.md",
				wordCountStart: 0,
				charCountStart: 0,
				changes: [{ timeKey: "09:00", w: 1000, c: 5000 }],
			});
			expect(await getCurrentCount(Unit.WORD, TargetCount.CURRENT_YEAR)).toBe(first);
		}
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
			pastDate ? first + 10 + 1000 : first + 10,
		);
	});

	it("past-only ranges are cached until REFRESH_EVERYTHING (any date, incl. Jan 1)", async () => {
		// daysAgo(10)..daysAgo(7): four seeded rows of 10 words each, and
		// never the pastDate used by the test above.
		const start = daysAgo(10);
		const end = daysAgo(7);
		expect(await getTotalValueInDateRange(start, end, Unit.WORD)).toBe(40);
		await getDB().dailyActivity.add({
			date: daysAgo(8),
			filePath: "past-range-new.md",
			wordCountStart: 0,
			charCountStart: 0,
			changes: [{ timeKey: "09:00", w: 1000, c: 5000 }],
		});
		// Cached: the new row is invisible until REFRESH_EVERYTHING.
		expect(await getTotalValueInDateRange(start, end, Unit.WORD)).toBe(40);
		state.emit(EVENTS.REFRESH_EVERYTHING);
		await new Promise((r) => window.setTimeout(r, 0));
		expect(await getTotalValueInDateRange(start, end, Unit.WORD)).toBe(1040);
	});
});
