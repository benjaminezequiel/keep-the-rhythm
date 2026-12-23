import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { state } from "../src/core/pluginState";
import { DEFAULT_SETTINGS, Unit } from "../src/defs/types";
import { sumTimeEntries } from "../src/utils/utils";
import type KeepTheRhythm from "../src/main";

const row = (date: string, filePath: string, w: number) => ({
	date,
	filePath,
	wordCountStart: 0,
	charCountStart: 0,
	changes: [{ timeKey: "09:00", w, c: w * 5 }],
});

describe("3.7 onExternalSettingsChange refreshes in-memory stats", () => {
	let plugin: KeepTheRhythm;
	beforeEach(async () => {
		const { default: KeepTheRhythmClass } = await import("../src/main");
		plugin = new KeepTheRhythmClass(
			{ vault: { adapter: { getResourcePath: () => "obsidian://vault" } } } as never,
			{} as never,
		);
		plugin.data = {
			schema: "0.2",
			settings: { ...DEFAULT_SETTINGS },
			stats: { dailyActivity: [row("2026-12-20", "local.md", 10)] },
		};
		// Seed the DB to match the local stats.
		state.setPlugin(plugin);
		await initDatabase();
		await getDB().dailyActivity.add(row("2026-12-20", "local.md", 10));
		// Incoming data (from sync) adds a row this device never saw.
		(
			plugin as unknown as { __setData: (d: unknown) => void }
		).__setData({
			schema: "0.2",
			settings: { ...DEFAULT_SETTINGS },
			stats: {
				dailyActivity: [
					row("2026-12-20", "local.md", 10),
					row("2026-12-21", "remote.md", 42),
				],
			},
		});
	});
	afterEach(async () => {
		closeDB();
	});

	it("applies the upsert to the DB and to this.data.stats.dailyActivity", async () => {
		await plugin.onExternalSettingsChange();
		const dbRows = await getDB().dailyActivity.toArray();
		expect(dbRows).toHaveLength(2);
		expect(plugin.data.stats!.dailyActivity).toHaveLength(2);
		const remote = plugin.data.stats!.dailyActivity.find(
			(r) => r.filePath === "remote.md",
		);
		expect(remote).toBeDefined();
		expect(sumTimeEntries(remote!, Unit.WORD, true)).toBe(42);
	});
});
