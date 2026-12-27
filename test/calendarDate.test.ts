import { describe, expect, it } from "@jest/globals";
import { formatDate, parseCalendarDate } from "../src/utils/dateUtils";

// TZ is set by the npm test process, so check the property that must hold
// in every timezone: the written day is the day we get back.
describe("#68 parseCalendarDate", () => {
	const day = (value: string | Date) => {
		const date = parseCalendarDate(value);
		return date && formatDate(date);
	};

	it("reads a date as that day at local midnight", () => {
		expect(day("2025-01-01")).toBe("2025-01-01");
		expect(day(" 2025-01-01 ")).toBe("2025-01-01");
		expect(parseCalendarDate("2025-01-01")?.getHours()).toBe(0);
	});

	it("reads dates saved by older versions of the settings tab", () => {
		expect(day("2025-01-01T00:00:00.000Z")).toBe("2025-01-01");
		expect(day(new Date("2025-01-01"))).toBe("2025-01-01");
	});

	it("still accepts other formats", () => {
		expect(day("2025/01/31")).toBe("2025-01-31");
	});

	it("returns undefined for empty or invalid values", () => {
		for (const value of ["", "soon", "2025-13-40", null, undefined]) {
			expect(parseCalendarDate(value)).toBeUndefined();
		}
		expect(parseCalendarDate(new Date("nope"))).toBeUndefined();
	});
});
