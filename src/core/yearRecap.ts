import { formatDate } from "@/utils/dateUtils";
import type { DailyActivity } from "@/db/types";
import { getDateStreaks } from "@/utils/utils";

const MAX_TOP_FILES = 10;

export interface RecapFile {
	filePath: string;
	words: number;
	/** Five-minute slots in which the note changed. */
	edits: number;
	/** Days on which the note changed. */
	days: number;
}

export interface YearRecap {
	year: number;
	totalWords: number;
	totalChars: number;
	/** Distinct dates with at least one activity row in the year. */
	daysTracked: number;
	bestDay: { date: string; words: number } | null;
	mostEditedFile: { filePath: string; words: number; edits: number } | null;
	busiestTime: { timeKey: string; words: number } | null;
	/** Days that ended with more words than they started. Unlike
	 * daysTracked, this ignores days where notes were only opened. */
	activeDays: number;
	/** Total words divided by activeDays. */
	averageWords: number;
	/** Days that met the writing goal. */
	goalDays: number;
	/** Longest run of goal days inside the year. */
	longestStreak: number;
	/** Words per month, January first. */
	months: number[];
	/** Words per weekday, Monday first. */
	weekdays: number[];
	/** Words per hour of the day, 0-23. */
	hours: number[];
	/** Words per date (YYYY-MM-DD), for dates with a row. */
	days: Record<string, number>;
	/** Notes with the most words added, highest first. */
	topFiles: RecapFile[];
}

const rowWords = (row: DailyActivity): number =>
	row.changes.reduce((sum, change) => sum + change.w, 0);
const rowChars = (row: DailyActivity): number =>
	row.changes.reduce((sum, change) => sum + change.c, 0);

/** A recap with what the interface needs to compare and switch years. */
export interface RecapView {
	recap: YearRecap;
	/** Words in the year before; only up to today's date when the recap
	 * is for the current year, so both cover the same period. Null when
	 * that year was not tracked from January. */
	previousWords: number | null;
	/** Oldest year with data. */
	firstYear: number;
	isCurrentYear: boolean;
}

/** Square cells that fill an area, each an equal part of `total` words. Cells
 * are about `minPitch` wide; with few words they grow, so that none stands for
 * less than a word, up to about `maxPitch`. */
export function getDotGrid(
	width: number,
	height: number,
	total: number,
	minPitch: number,
	maxPitch: number,
): { columns: number; rows: number; pitch: number; dots: number } {
	if (total <= 0 || width <= 0 || height <= 0) {
		return { columns: 0, rows: 0, pitch: minPitch, dots: 0 };
	}
	const wanted = Math.min(
		Math.max(Math.sqrt((width * height) / total), minPitch),
		maxPitch,
	);
	// Of the sizes close to that, the one that leaves the least room below.
	let columns = 1;
	let rows = 1;
	let leastRoom = Infinity;
	const most = Math.max(Math.floor(width / (wanted * 0.92)), 1);
	const fewest = Math.max(Math.floor(width / (wanted * 1.12)), 1);
	for (let count = fewest; count <= most; count++) {
		const pitch = width / count;
		const fitting = Math.floor(height / pitch);
		const room = height - fitting * pitch;
		if (fitting > 0 && room < leastRoom) {
			columns = count;
			rows = fitting;
			leastRoom = room;
		}
	}
	return {
		columns,
		rows,
		pitch: width / columns,
		dots: Math.min(columns * rows, total),
	};
}

export interface RecapDay {
	date: string;
	words: number;
	/** From 0 to 1, compared with a very good day of the same year. */
	value: number;
}

/** Every day of the year in order. The best few days all count as 1, so that
 * one exceptional day does not make the others look empty. */
export function getRecapDays({
	year,
	days,
}: Pick<YearRecap, "year" | "days">): RecapDay[] {
	const written = Object.values(days)
		.filter((words) => words > 0)
		.sort((a, b) => a - b);
	const good = written[Math.floor((written.length - 1) * 0.95)] ?? 1;
	const result: RecapDay[] = [];
	const day = new Date(year, 0, 1);
	while (day.getFullYear() === year) {
		const date = formatDate(day);
		const words = Math.max(days[date] ?? 0, 0);
		// The root brings out the many modest days.
		const value = Math.sqrt(Math.min(words / good, 1));
		result.push({ date, words, value });
		day.setDate(day.getDate() + 1);
	}
	return result;
}

/** Words added from `start` to `end` (YYYY-MM-DD), both included. */
export function sumWordsBetween(
	activities: DailyActivity[],
	start: string,
	end: string,
): number {
	return activities
		.filter((row) => row.date >= start && row.date <= end)
		.reduce((sum, row) => sum + rowWords(row), 0);
}

/** Words in the year before `year`, up to `through` (MM-DD). Null when
 * tracking started after that January, since a comparison with part of a
 * year would mislead. */
export function previousYearWords(
	previousRows: DailyActivity[],
	oldestDate: string | undefined,
	year: number,
	through: string,
): number | null {
	const previous = year - 1;
	if (!oldestDate || oldestDate > `${previous}-01-31`) return null;
	return sumWordsBetween(
		previousRows,
		`${previous}-01-01`,
		`${previous}-${through}`,
	);
}

/** Summarizes one calendar year from activity rows. Only the `changes`
 * deltas count (start counts are baselines, not writing). */
export function computeYearRecap(
	activities: DailyActivity[],
	year: number,
	completedDays: readonly string[] = [],
): YearRecap {
	const prefix = `${year}-`;
	const rows = activities.filter((row) => row.date.startsWith(prefix));

	let totalWords = 0;
	let totalChars = 0;
	const days = new Set<string>();
	const byDay = new Map<string, number>();
	const byFile = new Map<string, RecapFile>();
	const byTime = new Map<string, number>();
	const months = Array<number>(12).fill(0);
	const weekdays = Array<number>(7).fill(0);
	const hours = Array<number>(24).fill(0);

	for (const row of rows) {
		const words = rowWords(row);
		const chars = rowChars(row);
		totalWords += words;
		totalChars += chars;
		days.add(row.date);
		byDay.set(row.date, (byDay.get(row.date) ?? 0) + words);
		const file = byFile.get(row.filePath) ?? {
			filePath: row.filePath,
			words: 0,
			edits: 0,
			days: 0,
		};
		file.words += words;
		file.edits += row.changes.length;
		if (row.changes.length > 0) file.days++; // one row per note and day
		byFile.set(row.filePath, file);
		const [y, m, d] = row.date.split("-").map(Number);
		months[m - 1] += words;
		weekdays[(new Date(y, m - 1, d).getDay() + 6) % 7] += words;
		for (const change of row.changes) {
			hours[Number(change.timeKey.slice(0, 2))] += change.w;
			byTime.set(
				change.timeKey,
				(byTime.get(change.timeKey) ?? 0) + change.w,
			);
		}
	}

	let bestDay: YearRecap["bestDay"] = null;
	for (const [date, words] of [...byDay.entries()].sort((a, b) =>
		a[0].localeCompare(b[0]),
	)) {
		if (!bestDay || words > bestDay.words) bestDay = { date, words };
	}

	const files = [...byFile.values()].sort(
		(a, b) =>
			b.words - a.words ||
			b.edits - a.edits ||
			(a.filePath < b.filePath ? -1 : 1),
	);
	const mostEditedFile = files.length
		? {
				filePath: files[0].filePath,
				words: files[0].words,
				edits: files[0].edits,
			}
		: null;

	const activeDays = [...byDay.values()].filter((words) => words > 0).length;
	const goalDays = completedDays.filter((day) => day.startsWith(prefix));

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
		activeDays,
		averageWords: activeDays ? Math.round(totalWords / activeDays) : 0,
		goalDays: new Set(goalDays).size,
		longestStreak: getDateStreaks(goalDays).longestStreak,
		months,
		weekdays,
		hours,
		days: Object.fromEntries(byDay),
		topFiles: files
			.filter((file) => file.words > 0)
			.slice(0, MAX_TOP_FILES),
	};
}
