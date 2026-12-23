import { describe, expect, it } from "@jest/globals";
import { TargetCount } from "@/defs/types";
import {
	getSlotMenuPosition,
	slotShowsCalcType,
} from "@/ui/components/slotMenu";

describe("slotShowsCalcType", () => {
	it("hides the calculation choice for single-period slots", () => {
		for (const option of [
			TargetCount.CURRENT_FILE,
			TargetCount.CURRENT_DAY,
			TargetCount.LAST_DAY,
			TargetCount.WHOLE_VAULT,
			TargetCount.CURRENT_STREAK,
		]) {
			expect(slotShowsCalcType(option)).toBe(false);
		}
	});

	it("shows the calculation choice for range slots", () => {
		for (const option of [
			TargetCount.CURRENT_WEEK,
			TargetCount.CURRENT_MONTH,
			TargetCount.CURRENT_YEAR,
			TargetCount.LAST_WEEK,
			TargetCount.LAST_MONTH,
			TargetCount.LAST_YEAR,
		]) {
			expect(slotShowsCalcType(option)).toBe(true);
		}
	});
});

describe("getSlotMenuPosition", () => {
	const viewport = { width: 1000, height: 800 };
	const menu = { width: 240, height: 300 };

	it("floats below the button, right-aligned to it", () => {
		expect(
			getSlotMenuPosition(
				{ top: 100, right: 400, bottom: 124, left: 376 },
				menu,
				viewport,
			),
		).toEqual({ top: 132, left: 160, placement: "below" });
	});

	it("flips above the button when there is no room below", () => {
		expect(
			getSlotMenuPosition(
				{ top: 700, right: 400, bottom: 724, left: 376 },
				menu,
				viewport,
			),
		).toEqual({ top: 392, left: 160, placement: "above" });
	});

	it("clamps the left edge when the button sits near the viewport edge", () => {
		expect(
			getSlotMenuPosition(
				{ top: 100, right: 120, bottom: 124, left: 96 },
				menu,
				viewport,
			).left,
		).toBe(8);
	});

	it("clamps into the viewport when the menu fits neither above nor below", () => {
		expect(
			getSlotMenuPosition(
				{ top: 200, right: 400, bottom: 224, left: 376 },
				{ width: 240, height: 700 },
				{ width: 1000, height: 800 },
			),
		).toEqual({ top: 92, left: 160, placement: "below" });
	});
});
