import { describe, expect, it } from "@jest/globals";
import { TargetCount } from "@/defs/types";
import { slotShowsCalcType } from "@/ui/components/slotMenu";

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
