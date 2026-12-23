import { describe, expect, it } from "@jest/globals";
import { extractCanvasText } from "@/core/canvasCounting";

const canvas = (nodes: unknown) => JSON.stringify({ nodes, edges: [] });

describe("extractCanvasText", () => {
	it("joins only text-node text, ignoring file/link nodes", () => {
		const content = canvas([
			{ id: "1", type: "text", text: "hello world" },
			{ id: "2", type: "file", file: "notes.md" },
			{ id: "3", type: "text", text: "second note" },
		]);
		expect(extractCanvasText(content)).toBe("hello world\nsecond note");
	});

	it("returns an empty string for a valid canvas without text nodes", () => {
		expect(extractCanvasText(canvas([{ id: "1", type: "file" }]))).toBe("");
	});

	it("returns null for invalid JSON or non-canvas shapes", () => {
		expect(extractCanvasText("{not json")).toBeNull();
		expect(extractCanvasText(JSON.stringify({}))).toBeNull();
		expect(extractCanvasText(JSON.stringify({ nodes: "nope" }))).toBeNull();
		expect(extractCanvasText("plain markdown text")).toBeNull();
	});

	it("skips text nodes without a string text field", () => {
		expect(
			extractCanvasText(
				canvas([
					{ id: "1", type: "text" },
					{ id: "2", type: "text", text: "kept" },
				]),
			),
		).toBe("kept");
	});
});
