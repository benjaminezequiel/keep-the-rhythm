import { describe, expect, it } from "@jest/globals";
import { findCompletedDays } from "../src/core/streak";
import type { DailyActivity } from "../src/db/types";

const row = (
	date: string,
	filePath: string,
	wordCountStart: number,
	changes: DailyActivity["changes"],
): DailyActivity => ({
	date,
	filePath,
	wordCountStart,
	charCountStart: 0,
	changes,
});

describe("1.5 findCompletedDays", () => {
	it("ignores wordCountStart: opening a long note does not meet the goal", () => {
		const activities = [
			row("2026-12-20", "long.md", 5000, [{ timeKey: "09:00", w: 0, c: 0 }]),
		];
		expect(findCompletedDays(activities, 500, [])).toEqual([]);
	});

	it("uses the day total across files, not per-file", () => {
		const activities = [
			row("2026-12-20", "a.md", 0, [{ timeKey: "09:00", w: 300, c: 0 }]),
			row("2026-12-20", "b.md", 0, [{ timeKey: "09:10", w: 250, c: 0 }]),
		];
		expect(findCompletedDays(activities, 500, [])).toEqual(["2026-12-20"]);
	});

	it("uses >= : exactly the goal counts", () => {
		const activities = [
			row("2026-12-20", "a.md", 0, [{ timeKey: "09:00", w: 500, c: 0 }]),
		];
		expect(findCompletedDays(activities, 500, [])).toEqual(["2026-12-20"]);
	});

	it("below goal does not count", () => {
		const activities = [
			row("2026-12-20", "a.md", 0, [{ timeKey: "09:00", w: 499, c: 0 }]),
		];
		expect(findCompletedDays(activities, 500, [])).toEqual([]);
	});

	it("already-recorded days are not re-added and are never removed", () => {
		const activities = [
			row("2026-12-19", "a.md", 0, [{ timeKey: "09:00", w: 10, c: 0 }]),
		];
		expect(findCompletedDays(activities, 500, ["2026-12-19"])).toEqual([]);
	});
});
