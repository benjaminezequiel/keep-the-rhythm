import { describe, it, expect, beforeAll, afterAll } from "@jest/globals";
import { appendFileSync } from "node:fs";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { state } from "../src/core/pluginState";
import { DEFAULT_SETTINGS, Unit, TargetCount, type Language } from "../src/defs/types";
import { getLanguageBasedWordCount } from "../src/core/wordCounting";
import { getCurrentCount } from "../src/db/queries";
import { formatDate } from "../src/utils/dateUtils";

const LATIN: Language[] = ["LATIN", "NUMERIC" as never];

/** Deterministic pseudo-random words. */
function makeNote(wordTarget: number): string {
	const vocab = ["the", "quick", "brown", "fox", "jumps", "over", "lazy", "dog", "writing", "daily", "rhythm", "note"];
	let text = "";
	for (let i = 0; i < wordTarget; i++) {
		text += `${vocab[i % vocab.length]} `;
	}
	return text.trim();
}

function timeMs(fn: () => void, iterations: number): number {
	const start = performance.now();
	for (let i = 0; i < iterations; i++) fn();
	return (performance.now() - start) / iterations;
}

describe("benchmark (Phase 2 baseline)", () => {
	beforeAll(async () => {
		state.setPlugin({
			app: {
				vault: { adapter: { getResourcePath: () => "obsidian://vault" } },
			},
			data: {
				settings: { ...DEFAULT_SETTINGS, enabledLanguages: ["LATIN"] },
				stats: { dailyActivity: [] },
			},
		} as never);
		await initDatabase();
		// 3 years of generated history: ~1095 days, 2 files/day.
		const rows: Array<Record<string, unknown>> = [];
		const base = new Date();
		base.setDate(base.getDate() - 1095);
		for (let d = 0; d < 1095; d++) {
			const date = new Date(base);
			date.setDate(base.getDate() + d);
			const ds = formatDate(date);
			for (let f = 0; f < 2; f++) {
				rows.push({
					date: ds,
					filePath: `history/file-${f}.md`,
					wordCountStart: 0,
					charCountStart: 0,
					changes: [{ timeKey: "09:00", w: 100 + ((d + f) % 50), c: 500 }],
				});
			}
		}
		await getDB().dailyActivity.bulkAdd(rows as never);
	});

	afterAll(async () => {
		closeDB();
	});

	it("measures word counting per keystroke at 2k/10k/50k words", () => {
		for (const target of [2000, 10000, 50000]) {
			let text = makeNote(target);
			const ms = timeMs(() => {
				text += " word";
				getLanguageBasedWordCount(text, LATIN);
			}, 20);
			appendFileSync(
				"test/benchmark-results.txt",
				`wordCount ${target} words: ${ms.toFixed(2)} ms/keystroke\n`,
			);
		}
		expect(true).toBe(true);
	});

	it("measures getCurrentCount for today/year against 3 years history", async () => {
		const todayMs = await (async () => {
			const start = performance.now();
			for (let i = 0; i < 10; i++) {
				await getCurrentCount(Unit.WORD, TargetCount.CURRENT_DAY);
			}
			return (performance.now() - start) / 10;
		})();
		const yearMs = await (async () => {
			const start = performance.now();
			for (let i = 0; i < 5; i++) {
				await getCurrentCount(Unit.WORD, TargetCount.CURRENT_YEAR);
			}
			return (performance.now() - start) / 5;
		})();
		appendFileSync(
			"test/benchmark-results.txt",
			`getCurrentCount CURRENT_DAY ${todayMs.toFixed(2)} ms, CURRENT_YEAR ${yearMs.toFixed(2)} ms\n`,
		);
		expect(true).toBe(true);
	});
});
