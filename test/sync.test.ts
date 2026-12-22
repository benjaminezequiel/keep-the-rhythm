import { describe, expect, it } from "@jest/globals";
import {
	mergeDailyActivities,
	mergeDaysWithCompletedGoal,
} from "../src/core/syncMerge";
import type { DailyActivity } from "../src/db/types";

const row = (
	date: string,
	filePath: string,
	changes: DailyActivity["changes"],
	id?: number,
): DailyActivity => ({
	id,
	date,
	filePath,
	wordCountStart: 0,
	charCountStart: 0,
	changes,
});

describe("mergeDailyActivities (1.1)", () => {
	it("colliding ids: incoming id 7 must not replace unrelated local row with id 7", () => {
		const local = [
			row("2026-12-20", "a.md", [{ timeKey: "10:00", w: 10, c: 50 }], 7),
		];
		const incoming = [
			row("2026-12-20", "b.md", [{ timeKey: "10:00", w: 99, c: 495 }], 7),
		];
		const { upserts } = mergeDailyActivities(local, incoming);
		expect(upserts).toHaveLength(1);
		expect(upserts[0].filePath).toBe("b.md");
		// incoming id is never trusted / propagated
		expect(upserts[0].id).toBeUndefined();
	});

	it("same file on both devices: different timeKeys are unioned, not overwritten", () => {
		const local = [
			row("2026-12-20", "a.md", [{ timeKey: "10:00", w: 10, c: 50 }]),
		];
		const incoming = [
			row("2026-12-20", "a.md", [{ timeKey: "10:05", w: 5, c: 25 }]),
		];
		const { upserts } = mergeDailyActivities(local, incoming);
		expect(upserts).toHaveLength(1);
		expect(upserts[0].changes).toEqual(
			expect.arrayContaining([
				{ timeKey: "10:00", w: 10, c: 50 },
				{ timeKey: "10:05", w: 5, c: 25 },
			]),
		);
	});

	it("applying the same sync twice is idempotent (no double-counting)", () => {
		const local = [
			row("2026-12-20", "a.md", [{ timeKey: "10:00", w: 10, c: 50 }]),
		];
		const incoming = [
			row("2026-12-20", "a.md", [
				{ timeKey: "10:00", w: 12, c: 60 },
				{ timeKey: "10:05", w: 5, c: 25 },
			]),
		];
		const first = mergeDailyActivities(local, incoming).upserts;
		expect(first).toHaveLength(1);
		const second = mergeDailyActivities(first, incoming).upserts;
		expect(second).toEqual([]);
	});

	it("local rows absent from incoming are preserved (no deletion propagation without tombstones)", () => {
		const local = [
			row("2026-12-19", "gone-on-other.md", [
				{ timeKey: "09:00", w: 3, c: 15 },
			]),
		];
		const { upserts } = mergeDailyActivities(local, []);
		expect(upserts).toEqual([]);
	});

	it("identical rows produce no upserts", () => {
		const rows = [row("2026-12-20", "a.md", [{ timeKey: "10:00", w: 1, c: 5 }])];
		expect(mergeDailyActivities(rows, rows).upserts).toEqual([]);
	});
});

describe("mergeDaysWithCompletedGoal (1.1)", () => {
	it("unions and never removes recorded days", () => {
		expect(
			mergeDaysWithCompletedGoal(["2026-12-19"], ["2026-12-20", "2026-12-19"]),
		).toEqual(["2026-12-19", "2026-12-20"]);
		expect(mergeDaysWithCompletedGoal(["2026-12-19"], [])).toEqual([
			"2026-12-19",
		]);
	});
});
