import { describe, expect, it } from "@jest/globals";
import {
	DEFAULT_SETTINGS,
	deepMergeSettings,
	cloneDefaultSettings,
	TargetCount,
	Unit,
	CalculationType,
} from "../src/defs/types";

describe("3.1 deepMergeSettings", () => {
	it("fills missing nested defaults for existing users", () => {
		const saved = {
			heatmapConfig: { roundCells: false },
			sidebarConfig: { visibility: { showSlots: false } },
		};
		const merged = deepMergeSettings(saved);
		expect(merged.heatmapConfig.roundCells).toBe(false);
		// Nested defaults that shallow merge used to drop:
		expect(merged.heatmapConfig.intensityStops.low).toBe(100);
		expect(merged.heatmapConfig.colors?.light[0]).toBe("#e0e0e0");
		expect(merged.sidebarConfig.visibility.showSlots).toBe(false);
		expect(merged.sidebarConfig.visibility.showHeatmap).toBe(true);
		expect(merged.dailyWritingGoal).toBe(500);
	});

	it("replaces arrays instead of merging them", () => {
		const merged = deepMergeSettings({
			sidebarConfig: {
				slots: [
					{
						index: 0,
						option: TargetCount.CURRENT_DAY,
						unit: Unit.WORD,
						calc: CalculationType.TOTAL,
					},
				],
			},
		});
		expect(merged.sidebarConfig.slots).toHaveLength(1);
	});

	it("returns a deep clone: mutating the result does not corrupt DEFAULT_SETTINGS", () => {
		const merged = deepMergeSettings(undefined);
		merged.heatmapConfig.intensityStops.low = 999;
		merged.enabledLanguages.push("CJK");
		expect(DEFAULT_SETTINGS.heatmapConfig.intensityStops.low).toBe(100);
		expect(DEFAULT_SETTINGS.enabledLanguages).toEqual(["LATIN"]);
	});

	it("cloneDefaultSettings is independent of DEFAULT_SETTINGS", () => {
		const clone = cloneDefaultSettings();
		clone.backupConfig.maxNumberOfBackups = 42;
		expect(DEFAULT_SETTINGS.backupConfig.maxNumberOfBackups).toBe(3);
	});
});
