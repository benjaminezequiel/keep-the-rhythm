import { describe, expect, it } from "@jest/globals";
import { moveSlot } from "@/ui/components/slotOrder";

describe("moveSlot", () => {
	const slots = ["a", "b", "c", "d"];

	it("moves an item forward", () => {
		expect(moveSlot(slots, 0, 2)).toEqual(["b", "c", "a", "d"]);
	});

	it("moves an item backward", () => {
		expect(moveSlot(slots, 3, 1)).toEqual(["a", "d", "b", "c"]);
	});

	it("returns an equal array when from === to", () => {
		expect(moveSlot(slots, 1, 1)).toEqual(slots);
	});

	it("clamps out-of-range targets", () => {
		expect(moveSlot(slots, 0, 99)).toEqual(["b", "c", "d", "a"]);
		expect(moveSlot(slots, 3, -5)).toEqual(["d", "a", "b", "c"]);
	});

	it("ignores out-of-range sources without mutating the input", () => {
		expect(moveSlot(slots, -1, 1)).toEqual(slots);
		expect(moveSlot(slots, 9, 1)).toEqual(slots);
		expect(slots).toEqual(["a", "b", "c", "d"]);
	});
});
