import type { DailyActivity } from "@/db/types";

/** Notes of the mock year, most written first. */
const MOCK_NOTES = [
	"Projects/Novel draft.md",
	"Journal/Morning pages.md",
	"Research/Reading notes.md",
	"Ideas.md",
	"Essays/On walking.md",
	"Work/Meeting log.md",
	"Projects/Plugin roadmap.md",
	"Recipes.md",
	"Travel/Lisbon.md",
	"Letters.md",
	"Reviews/Books 2026.md",
	"Someday.md",
];

const pad = (value: number) => String(value).padStart(2, "0");

/** Makes up activity for every day from January 1 of the year before
 * `today` until `today`: more on weekdays and in the mornings, with busy
 * and quiet months and some days off. `notes` are used first, so that real
 * notes can appear at the top. */
export function createMockActivity(
	today: Date,
	notes: string[] = [],
	random: () => number = Math.random,
): DailyActivity[] {
	const paths = [...notes, ...MOCK_NOTES];
	const activities: DailyActivity[] = [];
	const day = new Date(today.getFullYear() - 1, 0, 1);
	for (; day <= today; day.setDate(day.getDate() + 1)) {
		const isWeekend = day.getDay() % 6 === 0;
		if (random() < (isWeekend ? 0.5 : 0.2)) continue;
		const season = 1 + 0.5 * Math.sin(day.getMonth() * 1.3 + 1);
		const date = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
		paths.forEach((filePath, rank) => {
			if (random() > 0.65 / (rank + 1) + 0.03) return;
			const changes: DailyActivity["changes"] = [];
			// Mostly around 9:00, sometimes around 21:00.
			const start = random() < 0.75 ? 9 : 21;
			const spread = Math.round((random() + random() - 1) * 3);
			const hour = Math.min(Math.max(start + spread, 0), 23);
			const slots = 1 + Math.floor(random() * 5);
			for (let slot = 0; slot < slots; slot++) {
				const w = Math.round((20 + random() * 160) * season);
				const c = Math.round(w * (5 + random()));
				changes.push({
					timeKey: `${pad(hour)}:${pad(slot * 5)}`,
					w,
					c,
				});
			}
			activities.push({
				date,
				filePath,
				wordCountStart: 0,
				charCountStart: 0,
				changes,
			});
		});
	}
	return activities;
}
