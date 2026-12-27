import { describe, expect, it } from "@jest/globals";
import { computeYearRecap } from "@/core/yearRecap";
import { createMockActivity } from "@/utils/mockActivity";

describe("createMockActivity", () => {
	let seed = 1;
	const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const rows = createMockActivity(
		new Date(2026, 11, 26),
		["Real.md"],
		random,
	);

	it("covers this year and the one before, one row per note and day", () => {
		const dates = rows.map((row) => row.date).sort();
		expect(dates[0] >= "2025-01-01").toBe(true);
		expect(dates[dates.length - 1] <= "2026-12-26").toBe(true);
		expect(new Set(rows.map((r) => `${r.date}|${r.filePath}`)).size).toBe(
			rows.length,
		);
	});

	it("makes a recap with every part filled in", () => {
		const recap = computeYearRecap(rows, 2026);
		expect(recap.topFiles[0].filePath).toBe("Real.md");
		expect(recap.topFiles).toHaveLength(10);
		expect(Math.min(...recap.months)).toBeGreaterThan(0);
		expect(Math.min(...recap.weekdays)).toBeGreaterThan(0);
	});
});
