import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { state } from "../src/core/pluginState";
import { getCurrentCount, clearPastRangeCache } from "../src/db/queries";
import { DEFAULT_SETTINGS, Unit, TargetCount } from "../src/defs/types";
import { formatDate } from "../src/utils/dateUtils";

function daysAgo(n: number): string {
	const d = new Date();
	d.setDate(d.getDate() - n);
	return formatDate(d);
}

describe("3.4 today-including targets reflect today's DB rows", () => {
	beforeEach(async () => {
		state.setPlugin({
			app: {
				vault: {
					adapter: { getResourcePath: () => "obsidian://vault" },
					getMarkdownFiles: () => [],
					cachedRead: async () => "",
				},
				workspace: { getActiveFile: () => null },
			},
			data: {
				settings: { ...DEFAULT_SETTINGS },
				stats: {
					dailyActivity: [],
					daysWithCompletedGoal: [daysAgo(1), state.today],
					wholeVaultWordCount: 100,
					wholeVaultCharCount: 500,
				},
			},
		} as never);
		await initDatabase();
		clearPastRangeCache();
		await getDB().dailyActivity.add({
			date: daysAgo(2),
			filePath: "past.md",
			wordCountStart: 0,
			charCountStart: 0,
			changes: [{ timeKey: "09:00", w: 10, c: 50 }],
		});
		await getDB().dailyActivity.add({
			date: state.today,
			filePath: "a.md",
			wordCountStart: 0,
			charCountStart: 0,
			changes: [{ timeKey: "09:00", w: 7, c: 35 }],
		});
	});
	afterEach(async () => {
		closeDB();
	});

	it("LAST_WEEK, LAST_MONTH, LAST_YEAR, CURRENT_WEEK, CURRENT_MONTH pick up today's change", async () => {
		const targets = [
			TargetCount.LAST_WEEK,
			TargetCount.LAST_MONTH,
			TargetCount.LAST_YEAR,
			TargetCount.CURRENT_WEEK,
			TargetCount.CURRENT_MONTH,
			TargetCount.CURRENT_YEAR,
			TargetCount.CURRENT_DAY,
		];
		const before = Object.fromEntries(
			await Promise.all(
				targets.map(async (t) => [t, await getCurrentCount(Unit.WORD, t)]),
			),
		) as Record<string, number>;
		await getDB()
			.dailyActivity.where("[date+filePath]")
			.equals([state.today, "a.md"])
			.modify((row) => {
				row.changes = [{ timeKey: "09:00", w: 107, c: 535 }];
			});
		for (const t of targets) {
			expect(await getCurrentCount(Unit.WORD, t)).toBe(before[t] + 100);
		}
	});

	it("LAST_DAY picks up today's change (last-24h window includes today)", async () => {
		const before = await getCurrentCount(Unit.WORD, TargetCount.LAST_DAY);
		await getDB()
			.dailyActivity.where("[date+filePath]")
			.equals([state.today, "a.md"])
			.modify((row) => {
				row.changes = [{ timeKey: "09:00", w: 107, c: 535 }];
			});
		expect(await getCurrentCount(Unit.WORD, TargetCount.LAST_DAY)).toBe(before + 100);
	});

	it("CURRENT_STREAK derives from daysWithCompletedGoal, not from the DB range", async () => {
		expect(await getCurrentCount(Unit.WORD, TargetCount.CURRENT_STREAK)).toBe(2);
	});

	it("WHOLE_VAULT returns the in-memory base that typing increments", async () => {
		expect(await getCurrentCount(Unit.WORD, TargetCount.WHOLE_VAULT)).toBe(100);
		state.plugin.data.stats!.wholeVaultWordCount = 115;
		expect(await getCurrentCount(Unit.WORD, TargetCount.WHOLE_VAULT)).toBe(115);
	});
});
