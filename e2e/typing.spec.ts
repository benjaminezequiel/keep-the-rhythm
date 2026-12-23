import { test, expect } from "@playwright/test";
import {
	createNote,
	launchObsidian,
	openNote,
	typeText,
	waitForDataJson,
	wordDeltaFor,
} from "./harness";

test("typing in a note saves the words to data.json", async () => {
	const obsidian = await launchObsidian();
	try {
		await createNote(obsidian.page, "note.md");
		await openNote(obsidian.page, "note.md");
		await typeText(obsidian.page, "one two three four five");

		const data = await waitForDataJson(obsidian.vault, (d) =>
			wordDeltaFor(d, "note.md") >= 5,
		);
		expect(data.schema).toBe("0.2");
		expect(wordDeltaFor(data, "note.md")).toBe(5);
	} finally {
		await obsidian.stop();
	}
});
