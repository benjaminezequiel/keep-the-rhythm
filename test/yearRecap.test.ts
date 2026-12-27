import { describe, expect, it } from "@jest/globals";
import {
	computeYearRecap,
	getDotGrid,
	getRecapDays,
	previousYearWords,
	sumWordsBetween,
} from "@/core/yearRecap";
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
				row("2026-01-02", "a.md", [
					["09:00", 30, 150],
					["18:00", 20, 100],
				]),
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

	it("sums words per date across notes", () => {
		const recap = computeYearRecap(
			[
				row("2026-01-02", "a.md", [["09:00", 30, 150]]),
				row("2026-01-02", "b.md", [["10:00", 5, 25]]),
				row("2026-01-04", "a.md", [["09:00", -4, -20]]),
			],
			2026,
		);
		expect(recap.days).toEqual({ "2026-01-02": 35, "2026-01-04": -4 });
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
			activeDays: 0,
			averageWords: 0,
			goalDays: 0,
			longestStreak: 0,
			months: Array(12).fill(0),
			weekdays: Array(7).fill(0),
			hours: Array(24).fill(0),
			days: {},
			topFiles: [],
		});
	});

	it("counts a day as written only when words were added", () => {
		const recap = computeYearRecap(
			[
				row("2026-01-01", "a.md", [["09:00", 30, 150]]),
				// Opening a note records a row without changes.
				row("2026-01-02", "a.md", []),
				row("2026-01-03", "a.md", [["09:00", -10, -50]]),
				row("2026-01-04", "a.md", [["09:00", 70, 350]]),
			],
			2026,
		);
		expect(recap.daysTracked).toBe(4);
		expect(recap.activeDays).toBe(2);
		expect(recap.averageWords).toBe(45); // 90 words over 2 days
	});

	it("groups words by month, weekday (Monday first) and hour", () => {
		const recap = computeYearRecap(
			[
				row("2026-01-05", "a.md", [
					["09:05", 10, 50],
					["09:55", 5, 25],
				]), // Monday
				row("2026-12-27", "a.md", [["23:00", 7, 35]]), // Sunday
			],
			2026,
		);
		expect([recap.months[0], recap.months[11]]).toEqual([15, 7]);
		expect([recap.weekdays[0], recap.weekdays[6]]).toEqual([15, 7]);
		expect([recap.hours[9], recap.hours[23]]).toEqual([15, 7]);
	});

	it("lists the ten notes with the most words, with days worked on", () => {
		const rows = Array.from({ length: 12 }, (_, i) =>
			row("2026-01-01", `${i}.md`, [["09:00", i, i * 5]]),
		);
		rows.push(row("2026-01-02", "11.md", [["09:00", 1, 5]]));
		rows.push(row("2026-01-03", "11.md", []));
		const { topFiles, mostEditedFile } = computeYearRecap(rows, 2026);
		expect(topFiles).toHaveLength(10);
		expect(topFiles[0]).toEqual({
			filePath: "11.md",
			words: 12,
			edits: 2,
			days: 2,
		});
		expect(topFiles[9].filePath).toBe("2.md");
		expect(mostEditedFile?.filePath).toBe("11.md");
	});

	it("leaves notes that lost words out of the top list", () => {
		const recap = computeYearRecap(
			[row("2026-01-01", "cut.md", [["09:00", -40, -200]])],
			2026,
		);
		expect(recap.topFiles).toEqual([]);
	});

	it("counts goal days and the longest streak within the year", () => {
		const recap = computeYearRecap([], 2026, [
			"2025-12-30",
			"2025-12-31",
			"2026-01-01",
			"2026-01-02",
			"2026-03-01",
		]);
		expect(recap.goalDays).toBe(3);
		expect(recap.longestStreak).toBe(2);
	});
});

describe("sumWordsBetween", () => {
	it("includes both ends and nothing outside them", () => {
		const rows = [
			row("2025-01-01", "a.md", [["09:00", 1, 5]]),
			row("2025-06-15", "a.md", [["09:00", 10, 50]]),
			row("2025-06-16", "a.md", [["09:00", 100, 500]]),
		];
		expect(sumWordsBetween(rows, "2025-01-01", "2025-06-15")).toBe(11);
	});
});

describe("previousYearWords", () => {
	const rows = [
		row("2025-01-05", "a.md", [["09:00", 10, 50]]),
		row("2025-12-31", "a.md", [["09:00", 5, 25]]),
	];

	it("sums the year before up to the given day", () => {
		expect(previousYearWords(rows, "2024-03-01", 2026, "12-31")).toBe(15);
		expect(previousYearWords(rows, "2024-03-01", 2026, "06-30")).toBe(10);
	});

	it("returns null when that year was only partly tracked", () => {
		expect(previousYearWords(rows, "2025-01-05", 2026, "12-31")).toBe(15);
		expect(previousYearWords(rows, "2025-04-01", 2026, "12-31")).toBeNull();
		expect(previousYearWords([], undefined, 2026, "12-31")).toBeNull();
	});
});

describe("getDotGrid", () => {
	it("fills the area, whatever the number of words", () => {
		for (const total of [2_000, 60_000, 144_010, 3_000_000]) {
			for (const [width, height] of [
				[662, 205],
				[662, 180],
				[320, 240],
			]) {
				const grid = getDotGrid(width, height, total, 10, 28);
				expect(grid.columns * grid.pitch).toBeCloseTo(width);
				expect(grid.rows * grid.pitch).toBeLessThanOrEqual(height);
				expect(grid.rows * grid.pitch).toBeGreaterThan(height * 0.93);
				expect(grid.dots).toBe(grid.columns * grid.rows);
			}
		}
	});

	it("never has more dots than words", () => {
		expect(getDotGrid(662, 205, 40, 10, 28).dots).toBe(40);
	});

	it("draws nothing without words or room", () => {
		expect(getDotGrid(662, 205, 0, 10, 28).dots).toBe(0);
		expect(getDotGrid(662, 205, -20, 10, 28).dots).toBe(0);
		expect(getDotGrid(0, 0, 500, 10, 28).dots).toBe(0);
	});
});

describe("getRecapDays", () => {
	it("has every day of the year in order", () => {
		const days = getRecapDays({ year: 2024, days: {} });
		expect(days).toHaveLength(366);
		expect(days[0].date).toBe("2024-01-01");
		expect(days[59].date).toBe("2024-02-29");
		expect(days[365].date).toBe("2024-12-31");
		expect(days.every(({ value }) => value === 0)).toBe(true);
		expect(getRecapDays({ year: 2026, days: {} })).toHaveLength(365);
	});

	it("grows with the words of a day", () => {
		const [first, second, third] = getRecapDays({
			year: 2026,
			days: { "2026-01-01": 100, "2026-01-02": 400 },
		});
		expect(first.value).toBeGreaterThan(0);
		expect(second.value).toBeGreaterThanOrEqual(first.value);
		expect(third.value).toBe(0);
	});

	it("is not flattened by one exceptional day", () => {
		const days: Record<string, number> = { "2026-03-01": 50_000 };
		for (let i = 10; i < 31; i++) days[`2026-01-${i}`] = 500;
		const result = getRecapDays({ year: 2026, days });
		expect(result.find((d) => d.date === "2026-01-10")?.value).toBe(1);
		expect(result.find((d) => d.date === "2026-03-01")?.value).toBe(1);
	});

	it("shows days on which more was deleted than written as empty", () => {
		const [day] = getRecapDays({ year: 2026, days: { "2026-01-01": -80 } });
		expect(day).toEqual({ date: "2026-01-01", words: 0, value: 0 });
	});
});
