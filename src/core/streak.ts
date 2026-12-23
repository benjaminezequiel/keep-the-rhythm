import { sumTimeEntries } from "@/utils/utils";
import type { DailyActivity } from "@/db/types";
import { Unit } from "@/defs/types";

/**
 * Dates whose day total of *deltas* (excluding `wordCountStart`, so opening
 * a long note does not count) reaches `goal` (>=, matching the live check),
 * excluding days already recorded. Never removes recorded days (1.5).
 */
export function findCompletedDays(
	activities: readonly DailyActivity[],
	goal: number,
	alreadyCompleted: readonly string[] | undefined,
): string[] {
	const totalsByDate = new Map<string, number>();
	for (const activity of activities) {
		totalsByDate.set(
			activity.date,
			(totalsByDate.get(activity.date) ?? 0) +
				sumTimeEntries(activity, Unit.WORD, true),
		);
	}
	const done = new Set(alreadyCompleted ?? []);
	return [...totalsByDate.entries()]
		.filter(([date, total]) => total >= goal && !done.has(date))
		.map(([date]) => date)
		.sort();
}

/**
 * Applies a streak change to `daysWithCompletedGoal` without mutating the
 * input. Returns `changed: false` when the day is already in (increase) or
 * already out (decrease) the set — callers must not save in that case (1.4).
 */
export function updateStreakDays(
	days: readonly string[] | undefined,
	today: string,
	increase: boolean,
): { days: string[]; changed: boolean } {
	const current = [...(days ?? [])];
	if (increase) {
		if (current.includes(today)) return { days: current, changed: false };
		return { days: [...current, today], changed: true };
	}
	if (!current.includes(today)) return { days: current, changed: false };
	return { days: current.filter((d) => d !== today), changed: true };
}
