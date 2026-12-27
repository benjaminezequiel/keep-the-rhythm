import { describe, expect, it } from "@jest/globals";
import { LiquidSurface } from "@/ui/components/recap/liquid";

const highest = (surface: LiquidSurface) =>
	Math.max(...Array.from(surface.heights, Math.abs));

describe("LiquidSurface", () => {
	it("stays flat until something touches it", () => {
		const surface = new LiquidSurface(20, 10);
		for (let i = 0; i < 50; i++) surface.step();
		expect(highest(surface)).toBe(0);
	});

	it("spreads a drop evenly, then comes to rest", () => {
		const surface = new LiquidSurface(41, 41);
		surface.drop(20.5, 20.5, 0.3);
		surface.step();
		expect(Math.abs(surface.at(32, 20))).toBeLessThan(1e-6);
		for (let i = 0; i < 35; i++) surface.step();
		expect(Math.abs(surface.at(32, 20))).toBeGreaterThan(1e-3);
		expect(surface.at(32, 20)).toBeCloseTo(surface.at(8, 20), 5);
		expect(surface.at(32, 20)).toBeCloseTo(surface.at(20, 32), 5);
		for (let i = 0; i < 900; i++) surface.step();
		expect(highest(surface)).toBeLessThan(0.005);
	});

	it("rises in front of a movement and sinks behind it", () => {
		const surface = new LiquidSurface(20, 10);
		surface.drag(10, 5, 0.2, 0);
		surface.step();
		expect(surface.at(11, 5)).toBeGreaterThan(0);
		expect(surface.at(8, 5)).toBeLessThan(0);
	});

	it("stays bounded under heavy use, also on a tiny grid", () => {
		for (const surface of [
			new LiquidSurface(50, 15),
			new LiquidSurface(1, 1),
		]) {
			for (let i = 0; i < 400; i++) {
				surface.drop(i % 50, i % 15, 1);
				surface.drag(i % 50, i % 15, 2, -2);
				surface.step();
			}
			expect(highest(surface)).toBeLessThanOrEqual(1);
			for (let i = 0; i < 1500; i++) surface.step();
			expect(highest(surface)).toBeLessThan(0.02);
		}
	});
});
