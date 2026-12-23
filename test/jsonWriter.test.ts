import { describe, expect, it, jest } from "@jest/globals";
import { JsonWriter } from "../src/core/jsonWriter";
import { updateStreakDays } from "../src/core/streak";

describe("updateStreakDays (1.4)", () => {
	it("adds on increase and reports changed", () => {
		expect(updateStreakDays([], "2026-12-22", true)).toEqual({
			days: ["2026-12-22"],
			changed: true,
		});
	});
	it("increase for an already-recorded day is a no-op", () => {
		expect(updateStreakDays(["2026-12-22"], "2026-12-22", true).changed).toBe(
			false,
		);
	});
	it("decrease for an absent day is a no-op (previously always saved)", () => {
		expect(updateStreakDays([], "2026-12-22", false).changed).toBe(false);
	});
	it("decrease removes a recorded day", () => {
		expect(updateStreakDays(["2026-12-21", "2026-12-22"], "2026-12-22", false)).toEqual({
			days: ["2026-12-21"],
			changed: true,
		});
	});
});

describe("JsonWriter (1.4)", () => {
	it("coalesces a burst into one write after the debounce", async () => {
		jest.useFakeTimers();
		const write = jest.fn(async () => undefined);
		const writer = new JsonWriter(write, 1000);
		writer.schedule();
		writer.schedule();
		writer.schedule();
		jest.advanceTimersByTime(999);
		expect(write).not.toHaveBeenCalled();
		jest.advanceTimersByTime(1);
		await Promise.resolve();
		await Promise.resolve();
		expect(write).toHaveBeenCalledTimes(1);
		jest.useRealTimers();
	});

	it("flush writes immediately and cancels the scheduled write", async () => {
		jest.useFakeTimers();
		const write = jest.fn(async () => undefined);
		const writer = new JsonWriter(write, 1000);
		writer.schedule();
		await writer.flush();
		expect(write).toHaveBeenCalledTimes(1);
		jest.advanceTimersByTime(2000);
		expect(write).toHaveBeenCalledTimes(1);
		jest.useRealTimers();
	});

	it("maxWait bounds nonstop scheduling: writes 10s after the first schedule despite resets", async () => {
		jest.useFakeTimers();
		const write = jest.fn(async () => undefined);
		const writer = new JsonWriter(write, 1000, 10000);
		writer.schedule();
		// Keep scheduling well before the 1s debounce would fire.
		for (let i = 0; i < 11; i++) {
			jest.advanceTimersByTime(900);
			writer.schedule();
			await Promise.resolve();
			await Promise.resolve();
			expect(write).not.toHaveBeenCalled();
		}
		// 11 * 900 = 9900ms elapsed; the next debounce would fire at 10900ms,
		// but the maxWait deadline is 10000ms from the first schedule.
		jest.advanceTimersByTime(99);
		await Promise.resolve();
		await Promise.resolve();
		expect(write).not.toHaveBeenCalled();
		jest.advanceTimersByTime(1);
		for (let i = 0; i < 5; i++) await Promise.resolve();
		expect(write).toHaveBeenCalledTimes(1);
		// A fresh schedule after the forced write starts a new window.
		writer.schedule();
		jest.advanceTimersByTime(1000);
		for (let i = 0; i < 5; i++) await Promise.resolve();
		expect(write).toHaveBeenCalledTimes(2);
		jest.useRealTimers();
	});

	it("a rejected write does not poison later flushes", async () => {
		const write = jest
			.fn<() => Promise<void>>()
			.mockRejectedValueOnce(new Error("disk"))
			.mockResolvedValue(undefined);
		const writer = new JsonWriter(write, 1000);
		writer.schedule();
		await writer.flush();
		expect(write).toHaveBeenCalledTimes(1);
		writer.schedule();
		await writer.flush();
		expect(write).toHaveBeenCalledTimes(2);
	});

	it("a second flush waits for a write already in flight", async () => {
		let release!: () => void;
		const write = jest.fn(
			() =>
				new Promise<void>((resolve) => {
					release = resolve;
				}),
		);
		const writer = new JsonWriter(write, 1000);
		writer.schedule();
		const first = writer.flush();
		let secondDone = false;
		const second = writer.flush().then(() => {
			secondDone = true;
		});
		await Promise.resolve();
		await Promise.resolve();
		expect(secondDone).toBe(false);
		release();
		await first;
		await second;
		expect(secondDone).toBe(true);
		expect(write).toHaveBeenCalledTimes(1);
	});

	it("flush with nothing pending does not write", async () => {
		const write = jest.fn(async () => undefined);
		await new JsonWriter(write).flush();
		expect(write).not.toHaveBeenCalled();
	});

	it("serializes overlapping flushes", async () => {
		let active = 0;
		let maxActive = 0;
		const write = jest.fn(async () => {
			active++;
			maxActive = Math.max(maxActive, active);
			await new Promise((r) => window.setTimeout(r, 10));
			active--;
		});
		const writer = new JsonWriter(write, 1000);
		writer.schedule();
		await Promise.all([writer.flush(), writer.flush()]);
		expect(maxActive).toBe(1);
	});
});
