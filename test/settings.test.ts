import { describe, expect, it } from "@jest/globals";
import {
	DEFAULT_SETTINGS,
	deepMergeSettings,
	cloneDefaultSettings,
	TargetCount,
	Unit,
	CalculationType,
} from "../src/defs/types";

describe("3.7 deepMergeSettings preserves user deletions and order", () => {
	const slot = (option: TargetCount) => ({
		index: 0,
		option,
		unit: Unit.WORD,
		calc: CalculationType.TOTAL,
	});

	it("user deleted all sidebar slots: empty array stays empty, defaults not restored", () => {
		const merged = deepMergeSettings({ sidebarConfig: { slots: [] } });
		expect(merged.sidebarConfig.slots).toEqual([]);
	});

	it("user deleted some slots and reordered the rest: taken as-is", () => {
		const merged = deepMergeSettings({
			sidebarConfig: {
				slots: [slot(TargetCount.LAST_MONTH), slot(TargetCount.CURRENT_DAY)],
			},
		});
		expect(merged.sidebarConfig.slots.map((s) => s.option)).toEqual([
			TargetCount.LAST_MONTH,
			TargetCount.CURRENT_DAY,
		]);
	});

	it("user colors replace defaults wholesale, not element-wise", () => {
		const merged = deepMergeSettings({
			heatmapConfig: { colors: { light: ["#111111"], dark: ["#222222"] } },
		});
		expect(merged.heatmapConfig.colors?.light).toEqual(["#111111"]);
		expect(merged.heatmapConfig.colors?.dark).toEqual(["#222222"]);
	});

	it("mutating the merged result does not mutate the saved input or DEFAULT_SETTINGS", () => {
		const saved = {
			sidebarConfig: { slots: [slot(TargetCount.CURRENT_DAY)] },
			enabledLanguages: ["LATIN", "CJK" as never],
		};
		const merged = deepMergeSettings(saved);
		merged.sidebarConfig.slots.push(slot(TargetCount.LAST_WEEK));
		merged.enabledLanguages.push("NUMERIC" as never);
		expect(saved.sidebarConfig.slots).toHaveLength(1);
		expect(saved.enabledLanguages).toEqual(["LATIN", "CJK"]);
		expect(DEFAULT_SETTINGS.enabledLanguages).toEqual(["LATIN"]);
		expect(DEFAULT_SETTINGS.sidebarConfig.slots).toHaveLength(3);
	});
});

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
