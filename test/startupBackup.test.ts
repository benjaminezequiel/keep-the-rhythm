import { describe, expect, it } from "@jest/globals";
import {
	snapshotLoadedData,
	needsPreMigrationBackup,
} from "../src/core/startupBackup";

describe("startup backup snapshot (3.5)", () => {
	it("snapshot is isolated from later mutation of the loaded data", () => {
		const loaded = {
			schema: "0.1",
			settings: { dailyWritingGoal: 500 },
			stats: { dailyActivity: [{ date: "2026-12-20", w: 10 }] },
		};
		const snapshot = snapshotLoadedData(loaded);
		loaded.stats.dailyActivity[0].w = 999;
		loaded.settings.dailyWritingGoal = 1;
		expect(snapshot).toEqual({
			schema: "0.1",
			settings: { dailyWritingGoal: 500 },
			stats: { dailyActivity: [{ date: "2026-12-20", w: 10 }] },
		});
	});

	it("snapshot of null stays null", () => {
		expect(snapshotLoadedData(null)).toBeNull();
	});

	it("pre-migration backup is required only for a different schema", () => {
		expect(needsPreMigrationBackup({ schema: "0.1" }, "0.2")).toBe(true);
		expect(needsPreMigrationBackup({ schema: "0.2" }, "0.2")).toBe(false);
		expect(needsPreMigrationBackup(null, "0.2")).toBe(false);
		expect(needsPreMigrationBackup({}, "0.2")).toBe(true);
	});
});
