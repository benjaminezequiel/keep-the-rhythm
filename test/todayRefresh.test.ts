import { describe, expect, it } from "@jest/globals";
import { TargetCount } from "../src/defs/types";
import { dependsOnToday } from "../src/ui/components/todayRefresh";

describe("dependsOnToday (3.4)", () => {
	it("every TargetCount includes today and must refresh on REFRESH_TODAY", () => {
		for (const option of Object.values(TargetCount)) {
			expect(dependsOnToday(option)).toBe(true);
		}
	});
});
