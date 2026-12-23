import { describe, expect, it } from "@jest/globals";
import { parseSource } from "../src/core/codeBlocks";

describe("ktr-entries source parsing", () => {
	it("parses includes, excludes and starts_with filters plus a date", () => {
		const { date, filters } = parseSource(
			'2026-12-20\nfilePath includes "journal"\nfilePath excludes "draft"\nfilePath starts_with "notes/"',
		);
		expect(date).toBe("2026-12-20");
		expect(filters).toEqual([
			{ type: "includes", value: "journal" },
			{ type: "excludes", value: "draft" },
			{ type: "startsWith", value: "notes/" },
		]);
	});

	it("treats an unrecognised line as a date and empty source as no filters", () => {
		expect(parseSource("2026-12-20")).toEqual({
			date: "2026-12-20",
			filters: [],
		});
		expect(parseSource("  \n ")).toEqual({ filters: [] });
	});
});
