import { describe, expect, it } from "@jest/globals";
import { computeYearRecap } from "@/core/yearRecap";
import type { DailyActivity } from "@/db/types";

const row = (
	date: string,
	filePath: string,
	changes: Array<[string, number, number]>,
): DailyActivity => ({
	date,
	filePath,
	wordCountStart: 0,
	charCountStart: 0,
	changes: changes.map(([timeKey, w, c]) => ({ timeKey, w, c })),
});

describe("computeYearRecap", () => {
	it("totals only the requested year", () => {
		const recap = computeYearRecap(
			[
				row("2026-03-01", "a.md", [["09:00", 10, 50]]),
				row("2025-03-01", "a.md", [["09:00", 999, 4995]]),
			],
			2026,
		);
		expect(recap.totalWords).toBe(10);
		expect(recap.totalChars).toBe(50);
		expect(recap.daysTracked).toBe(1);
	});

	it("finds the best day, most-edited file and busiest time", () => {
		const recap = computeYearRecap(
			[
				row("2026-01-02", "a.md", [["09:00", 30, 150], ["18:00", 20, 100]]),
				row("2026-01-03", "b.md", [["09:00", 40, 200]]),
				row("2026-01-03", "a.md", [["18:00", 25, 125]]),
			],
			2026,
		);
		expect(recap.bestDay).toEqual({ date: "2026-01-03", words: 65 });
		expect(recap.mostEditedFile).toEqual({
			filePath: "a.md",
			words: 75,
			edits: 3,
		});
		expect(recap.busiestTime).toEqual({ timeKey: "09:00", words: 70 });
	});

	it("breaks best-day ties by earliest date", () => {
		const recap = computeYearRecap(
			[
				row("2026-02-02", "a.md", [["09:00", 10, 50]]),
				row("2026-02-01", "a.md", [["09:00", 10, 50]]),
			],
			2026,
		);
		expect(recap.bestDay).toEqual({ date: "2026-02-01", words: 10 });
	});

	it("returns nulls for an empty year", () => {
		expect(computeYearRecap([], 2026)).toEqual({
			year: 2026,
			totalWords: 0,
			totalChars: 0,
			daysTracked: 0,
			bestDay: null,
			mostEditedFile: null,
			busiestTime: null,
		});
	});
});
