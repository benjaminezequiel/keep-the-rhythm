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

describe("mergeDailyActivities renames, multi-row (review of 92e7b47)", () => {
	const localA = row("2026-12-20", "a.md", [
		{ timeKey: "10:00", w: 10, c: 50 },
		{ timeKey: "10:05", w: 5, c: 25 },
	]);
	const incomingB = row("2026-12-20", "b.md", [
		{ timeKey: "10:00", w: 10, c: 50 },
		{ timeKey: "10:05", w: 5, c: 25 },
		{ timeKey: "10:15", w: 3, c: 15 },
	]);
	const incomingAExtra = row("2026-12-20", "a.md", [
		{ timeKey: "10:00", w: 10, c: 50 },
		{ timeKey: "10:05", w: 5, c: 25 },
		{ timeKey: "10:20", w: 100, c: 500 },
	]);

	it("incoming contains both old and new paths (new first): one merged row, nothing lost", () => {
		const { upserts, removes } = mergeDailyActivities(
			[localA],
			[incomingB, incomingAExtra],
		);
		expect(upserts).toHaveLength(1);
		expect(upserts[0].filePath).toBe("b.md");
		expect(upserts[0].changes).toEqual(
			expect.arrayContaining([
				{ timeKey: "10:15", w: 3, c: 15 },
				{ timeKey: "10:20", w: 100, c: 500 },
			]),
		);
		expect(removes).toEqual([{ date: "2026-12-20", filePath: "a.md" }]);
	});

	it("incoming contains both old and new paths (old first): same single merged row", () => {
		const { upserts, removes } = mergeDailyActivities(
			[localA],
			[incomingAExtra, incomingB],
		);
		expect(upserts).toHaveLength(1);
		expect(upserts[0].filePath).toBe("b.md");
		expect(upserts[0].changes).toHaveLength(4);
		expect(removes).toEqual([{ date: "2026-12-20", filePath: "a.md" }]);
	});

	it("picks the best-matching candidate, not the first", () => {
		const localX = row("2026-12-20", "x.md", [
			{ timeKey: "10:00", w: 10, c: 50 },
			{ timeKey: "10:05", w: 5, c: 25 },
			{ timeKey: "10:06", w: 1, c: 5 },
		]);
		const localA2 = row("2026-12-20", "a.md", [
			{ timeKey: "10:00", w: 10, c: 50 },
			{ timeKey: "10:05", w: 5, c: 25 },
			{ timeKey: "10:10", w: 7, c: 35 },
			{ timeKey: "10:11", w: 2, c: 10 },
		]);
		const { upserts, removes } = mergeDailyActivities([localX, localA2], [
			row("2026-12-20", "b.md", [
				{ timeKey: "10:00", w: 10, c: 50 },
				{ timeKey: "10:05", w: 5, c: 25 },
				{ timeKey: "10:10", w: 7, c: 35 },
				{ timeKey: "10:15", w: 3, c: 15 },
			]),
		]);
		expect(upserts).toHaveLength(1);
		expect(upserts[0].filePath).toBe("b.md");
		expect(upserts[0].changes).toEqual(
			expect.arrayContaining([{ timeKey: "10:11", w: 2, c: 10 }]),
		);
		expect(removes).toEqual([{ date: "2026-12-20", filePath: "a.md" }]);
	});

	it("tied candidates are ambiguous: no rename", () => {
		const localX = row("2026-12-20", "x.md", [
			{ timeKey: "10:00", w: 10, c: 50 },
			{ timeKey: "10:05", w: 5, c: 25 },
			{ timeKey: "10:06", w: 1, c: 5 },
		]);
		const localY = row("2026-12-20", "y.md", [
			{ timeKey: "10:00", w: 10, c: 50 },
			{ timeKey: "10:05", w: 5, c: 25 },
			{ timeKey: "10:07", w: 2, c: 10 },
		]);
		const { upserts, removes } = mergeDailyActivities([localX, localY], [
			row("2026-12-20", "b.md", [
				{ timeKey: "10:00", w: 10, c: 50 },
				{ timeKey: "10:05", w: 5, c: 25 },
			]),
		]);
		expect(upserts).toHaveLength(1);
		expect(upserts[0].filePath).toBe("b.md");
		expect(removes).toEqual([]);
	});
});

describe("mergeDailyActivities renames, review findings", () => {
	const mergedB = row("2026-12-20", "b.md", [
		{ timeKey: "10:00", w: 10, c: 50 },
		{ timeKey: "10:05", w: 5, c: 25 },
		{ timeKey: "10:15", w: 3, c: 15 },
		{ timeKey: "10:20", w: 100, c: 500 },
	]);
	const incomingB = row("2026-12-20", "b.md", [
		{ timeKey: "10:00", w: 10, c: 50 },
		{ timeKey: "10:05", w: 5, c: 25 },
		{ timeKey: "10:15", w: 3, c: 15 },
	]);
	const incomingA = row("2026-12-20", "a.md", [
		{ timeKey: "10:00", w: 10, c: 50 },
		{ timeKey: "10:05", w: 5, c: 25 },
		{ timeKey: "10:20", w: 100, c: 500 },
	]);

	it("re-syncing the same both-path payload after a rename does not flip back to the old path", () => {
		const result = mergeDailyActivities([mergedB], [incomingB, incomingA]);
		expect(result.upserts).toEqual([]);
		expect(result.removes).toEqual([]);
		const reversed = mergeDailyActivities([mergedB], [incomingA, incomingB]);
		expect(reversed.upserts).toEqual([]);
		expect(reversed.removes).toEqual([]);
	});

	it("intermediate and final rename paths in one payload fold into the final path only", () => {
		const local = [
			row("2026-12-20", "a.md", [
				{ timeKey: "10:00", w: 10, c: 50 },
				{ timeKey: "10:05", w: 5, c: 25 },
			]),
		];
		const intermediate = row("2026-12-20", "b.md", [
			{ timeKey: "10:00", w: 10, c: 50 },
			{ timeKey: "10:05", w: 5, c: 25 },
			{ timeKey: "10:15", w: 3, c: 15 },
		]);
		const final = row("2026-12-20", "c.md", [
			{ timeKey: "10:00", w: 10, c: 50 },
			{ timeKey: "10:05", w: 5, c: 25 },
			{ timeKey: "10:15", w: 3, c: 15 },
			{ timeKey: "10:30", w: 9, c: 45 },
		]);
		for (const payload of [
			[intermediate, final],
			[final, intermediate],
		]) {
			const { upserts, removes } = mergeDailyActivities(local, payload);
			expect(upserts).toHaveLength(1);
			expect(upserts[0].filePath).toBe("c.md");
			expect(upserts[0].changes).toHaveLength(4);
			expect(removes).toEqual([{ date: "2026-12-20", filePath: "a.md" }]);
		}
	});

	it("a recreated file at the old path is a new row, not folded into the rename", () => {
		const local = [
			row("2026-12-20", "a.md", [
				{ timeKey: "10:00", w: 10, c: 50 },
				{ timeKey: "10:05", w: 5, c: 25 },
			]),
		];
		const renamed = row("2026-12-20", "b.md", [
			{ timeKey: "10:00", w: 10, c: 50 },
			{ timeKey: "10:05", w: 5, c: 25 },
			{ timeKey: "10:15", w: 3, c: 15 },
		]);
		const recreated = {
			...row("2026-12-20", "a.md", [{ timeKey: "12:00", w: 4, c: 20 }]),
			wordCountStart: 77,
			charCountStart: 385,
		};
		for (const payload of [
			[renamed, recreated],
			[recreated, renamed],
		]) {
			const { upserts, removes } = mergeDailyActivities(local, payload);
			expect(upserts.map((u) => u.filePath).sort()).toEqual(["a.md", "b.md"]);
			const aRow = upserts.find((u) => u.filePath === "a.md")!;
			expect(aRow.wordCountStart).toBe(77);
			expect(aRow.changes).toEqual([{ timeKey: "12:00", w: 4, c: 20 }]);
			expect(removes).toEqual([]);
		}
	});
});

describe("mergeDailyActivities conflicts (3.3)", () => {
	it("same timeKey: larger absolute change wins over a stale incoming copy", () => {
		const local = [row("2026-12-20", "a.md", [{ timeKey: "10:00", w: 20, c: 100 }])];
		const incoming = [row("2026-12-20", "a.md", [{ timeKey: "10:00", w: 12, c: 60 }])];
		const { upserts } = mergeDailyActivities(local, incoming);
		expect(upserts).toEqual([]);
	});

	it("same timeKey: larger incoming change replaces a smaller local one, idempotently", () => {
		const local = [row("2026-12-20", "a.md", [{ timeKey: "10:00", w: 12, c: 60 }])];
		const incoming = [row("2026-12-20", "a.md", [{ timeKey: "10:00", w: 25, c: 125 }])];
		const first = mergeDailyActivities(local, incoming).upserts;
		expect(first).toHaveLength(1);
		expect(first[0].changes).toEqual([{ timeKey: "10:00", w: 25, c: 125 }]);
		expect(mergeDailyActivities(first, incoming).upserts).toEqual([]);
	});

	it("same timeKey: equal magnitudes converge to the incoming value", () => {
		const local = [row("2026-12-20", "a.md", [{ timeKey: "10:00", w: 10, c: 50 }])];
		const incoming = [row("2026-12-20", "a.md", [{ timeKey: "10:00", w: -10, c: -50 }])];
		const first = mergeDailyActivities(local, incoming).upserts;
		expect(first).toHaveLength(1);
		expect(first[0].changes).toEqual([{ timeKey: "10:00", w: -10, c: -50 }]);
		expect(mergeDailyActivities(first, incoming).upserts).toEqual([]);
	});

	it("same timeKey: absolute value decides, so a larger deletion beats a smaller addition", () => {
		const local = [row("2026-12-20", "a.md", [{ timeKey: "10:00", w: -20, c: -100 }])];
		const incoming = [row("2026-12-20", "a.md", [{ timeKey: "10:00", w: 12, c: 60 }])];
		expect(mergeDailyActivities(local, incoming).upserts).toEqual([]);
	});
});

describe("mergeDailyActivities renames (3.2)", () => {
	const localRow = row("2026-12-20", "a.md", [
		{ timeKey: "10:00", w: 10, c: 50 },
		{ timeKey: "10:05", w: 5, c: 25 },
		{ timeKey: "10:10", w: 7, c: 35 },
	]);
	const renamedRow = row("2026-12-20", "b.md", [
		{ timeKey: "10:00", w: 10, c: 50 },
		{ timeKey: "10:05", w: 5, c: 25 },
		{ timeKey: "10:15", w: 3, c: 15 },
	]);

	it("renamed file: incoming new path with shared history merges under the new path and removes the old", () => {
		const { upserts, removes } = mergeDailyActivities([localRow], [renamedRow]);
		expect(upserts).toHaveLength(1);
		expect(upserts[0].filePath).toBe("b.md");
		expect(upserts[0].changes).toEqual(
			expect.arrayContaining([
				{ timeKey: "10:00", w: 10, c: 50 },
				{ timeKey: "10:05", w: 5, c: 25 },
				{ timeKey: "10:10", w: 7, c: 35 },
				{ timeKey: "10:15", w: 3, c: 15 },
			]),
		);
		expect(upserts[0].changes).toHaveLength(4);
		expect(removes).toEqual([{ date: "2026-12-20", filePath: "a.md" }]);
		// Idempotent: merging the result again changes nothing.
		const again = mergeDailyActivities(upserts, [renamedRow]);
		expect(again.upserts).toEqual([]);
		expect(again.removes).toEqual([]);
	});

	it("distinct files sharing one identical slot are not merged as a rename", () => {
		const local = [row("2026-12-20", "a.md", [{ timeKey: "10:00", w: 5, c: 25 }])];
		const incoming = [row("2026-12-20", "b.md", [{ timeKey: "10:00", w: 5, c: 25 }])];
		const { upserts, removes } = mergeDailyActivities(local, incoming);
		expect(upserts).toHaveLength(1);
		expect(upserts[0].filePath).toBe("b.md");
		expect(removes).toEqual([]);
	});

	it("overlapping timeKeys with different values are not a rename", () => {
		const incoming = row("2026-12-20", "b.md", [
			{ timeKey: "10:00", w: 99, c: 495 },
			{ timeKey: "10:05", w: 98, c: 490 },
		]);
		const { upserts, removes } = mergeDailyActivities([localRow], [incoming]);
		expect(upserts).toHaveLength(1);
		expect(upserts[0].filePath).toBe("b.md");
		expect(upserts[0].changes).toHaveLength(2);
		expect(removes).toEqual([]);
	});

	it("different start counts are not a rename even with shared history", () => {
		const incoming = {
			...renamedRow,
			wordCountStart: 42,
			charCountStart: 210,
		};
		const { upserts, removes } = mergeDailyActivities([localRow], [incoming]);
		expect(upserts).toHaveLength(1);
		expect(upserts[0].filePath).toBe("b.md");
		expect(removes).toEqual([]);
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
