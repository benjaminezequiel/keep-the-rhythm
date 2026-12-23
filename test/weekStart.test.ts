import { describe, expect, it } from "@jest/globals";
import { getDateForCell } from "../src/utils/utils";
import { formatDate } from "../src/utils/dateUtils";

describe("52/127 week-start-aware cell dates", () => {
	it("anchors the current week on Monday by default", () => {
		const RealDate = window.Date;
		const fixed = new RealDate(2026, 11, 22, 12, 0, 0); // Tuesday
		class StubDate extends RealDate {
			constructor(...args: [number] | []) {
				if (args.length) super(args[0]);
				else super(fixed.getTime());
			}
			static now() {
				return fixed.getTime();
			}
		}
		window.Date = StubDate as DateConstructor;
		try {
			// Last week (index 1 of 2) is the current week.
			expect(formatDate(getDateForCell(1, 0, 2))).toBe("2026-12-21"); // Mon
			expect(formatDate(getDateForCell(1, 1, 2))).toBe("2026-12-22"); // Tue
			// Sunday-first: day 0 is Sunday Dec 20, Tue is day 2.
			expect(formatDate(getDateForCell(1, 0, 2, undefined, 6))).toBe(
				"2026-12-20",
			);
			expect(formatDate(getDateForCell(1, 2, 2, undefined, 6))).toBe(
				"2026-12-22",
			);
			// Base date anchors day 0 on the base date itself.
			const base = new RealDate(2026, 11, 20, 12, 0, 0); // Sunday
			expect(formatDate(getDateForCell(0, 0, 2, base))).toBe("2026-12-20");
			expect(formatDate(getDateForCell(0, 1, 2, base))).toBe("2026-12-21");
		} finally {
			window.Date = RealDate;
		}
	});
});
