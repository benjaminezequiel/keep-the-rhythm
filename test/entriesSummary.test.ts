import { describe, expect, it } from "@jest/globals";
import { Unit } from "../src/defs/types";
import { describeEntries } from "../src/ui/components/entriesSummary";

describe("#47 describeEntries", () => {
	it("adds up the day", () => {
		expect(describeEntries([1200, 40, -6], Unit.WORD, false)).toBe(
			`${(1234).toLocaleString()} words in 3 notes`,
		);
	});

	it("uses the singular, the unit, and says when the goal was met", () => {
		expect(describeEntries([1], Unit.CHAR, true)).toBe(
			"1 char in 1 note · Goal met",
		);
	});
});
