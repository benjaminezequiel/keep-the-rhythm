import { describe, expect, it } from "@jest/globals";
import {
	formatDistance,
	formatDuration,
	getLandmarksAround,
	lineLength,
} from "@/core/recapEstimates";

describe("lineLength", () => {
	it("grows with the characters and the text size", () => {
		// 72 pt is one inch, so each character is half an inch wide.
		expect(lineLength(2, 72)).toBeCloseTo(0.0254);
		expect(lineLength(684_455, 12)).toBeCloseTo(1448.8, 0);
	});

	it("is never negative", () => {
		expect(lineLength(-50, 12)).toBe(0);
	});
});

describe("getLandmarksAround", () => {
	it("finds the landmark passed and the next one", () => {
		const { passed, next } = getLandmarksAround(1449);
		expect(passed?.meters).toBe(828);
		expect(next?.meters).toBe(2737);
	});

	it("handles lengths outside the list", () => {
		expect(getLandmarksAround(1).passed).toBeNull();
		expect(getLandmarksAround(1).next?.meters).toBe(12);
		expect(getLandmarksAround(1e9).next).toBeNull();
		expect(getLandmarksAround(1e9).passed).not.toBeNull();
	});
});

describe("formatting", () => {
	it("picks a readable unit", () => {
		expect(formatDistance(2.54)).toBe("2.5 m");
		expect(formatDistance(330.4)).toBe("330 m");
		expect(formatDistance(42_195)).toBe("42 km");
		expect(formatDuration(0.2)).toBe("Under 1 min");
		expect(formatDuration(45)).toBe("45 min");
		expect(formatDuration(150)).toBe("3 h");
	});
});
