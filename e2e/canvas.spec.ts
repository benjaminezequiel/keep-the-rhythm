import { expect, test } from "@playwright/test";
import {
	createNote,
	launchObsidian,
	waitForDataJson,
	wordDeltaFor,
} from "./harness";

test("canvas text nodes are counted", async () => {
	const obsidian = await launchObsidian();
	try {
		const page = obsidian.page;
		const canvas = JSON.stringify({
			nodes: [
				{ id: "1", type: "text", text: "one two" },
				{ id: "2", type: "file", file: "notes.md" },
				{ id: "3", type: "text", text: "three" },
			],
			edges: [],
		});
		await createNote(page, "board.canvas", canvas);
		const data = await waitForDataJson(obsidian.vault, (d) =>
			wordDeltaFor(d, "board.canvas") >= 3,
		);
		expect(wordDeltaFor(data, "board.canvas")).toBe(3);
	} finally {
		await obsidian.stop();
	}
});
