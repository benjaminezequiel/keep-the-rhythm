import type { DailyActivity } from "@/db/types";

export interface YearRecap {
	year: number;
	totalWords: number;
	totalChars: number;
	/** Distinct dates with at least one activity row in the year. */
	daysTracked: number;
	bestDay: { date: string; words: number } | null;
	mostEditedFile: { filePath: string; words: number; edits: number } | null;
	busiestTime: { timeKey: string; words: number } | null;
}

const rowWords = (row: DailyActivity): number =>
	row.changes.reduce((sum, change) => sum + change.w, 0);
const rowChars = (row: DailyActivity): number =>
	row.changes.reduce((sum, change) => sum + change.c, 0);

/** Summarizes one calendar year from activity rows. Only the `changes`
 * deltas count (start counts are baselines, not writing). */
export function computeYearRecap(
	activities: DailyActivity[],
	year: number,
): YearRecap {
	const prefix = `${year}-`;
	const rows = activities.filter((row) => row.date.startsWith(prefix));

	let totalWords = 0;
	let totalChars = 0;
	const days = new Set<string>();
	const byDay = new Map<string, number>();
	const byFile = new Map<string, { words: number; edits: number }>();
	const byTime = new Map<string, number>();

	for (const row of rows) {
		const words = rowWords(row);
		const chars = rowChars(row);
		totalWords += words;
		totalChars += chars;
		days.add(row.date);
		byDay.set(row.date, (byDay.get(row.date) ?? 0) + words);
		const file = byFile.get(row.filePath) ?? { words: 0, edits: 0 };
		file.words += words;
		file.edits += row.changes.length;
		byFile.set(row.filePath, file);
		for (const change of row.changes) {
			byTime.set(change.timeKey, (byTime.get(change.timeKey) ?? 0) + change.w);
		}
	}

	let bestDay: YearRecap["bestDay"] = null;
	for (const [date, words] of [...byDay.entries()].sort((a, b) =>
		a[0].localeCompare(b[0]),
	)) {
		if (!bestDay || words > bestDay.words) bestDay = { date, words };
	}

	let mostEditedFile: YearRecap["mostEditedFile"] = null;
	for (const [filePath, stats] of byFile.entries()) {
		if (
			!mostEditedFile ||
			stats.words > mostEditedFile.words ||
			(stats.words === mostEditedFile.words &&
				(stats.edits > mostEditedFile.edits ||
					(stats.edits === mostEditedFile.edits &&
						filePath < mostEditedFile.filePath)))
		) {
			mostEditedFile = { filePath, ...stats };
		}
	}

	let busiestTime: YearRecap["busiestTime"] = null;
	for (const [timeKey, words] of [...byTime.entries()].sort((a, b) =>
		a[0].localeCompare(b[0]),
	)) {
		if (!busiestTime || words > busiestTime.words) {
			busiestTime = { timeKey, words };
		}
	}

	return {
		year,
		totalWords,
		totalChars,
		daysTracked: days.size,
		bestDay,
		mostEditedFile,
		busiestTime,
	};
}
