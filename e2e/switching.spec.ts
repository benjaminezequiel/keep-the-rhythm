import { test, expect } from "@playwright/test";
import {
	createNote,
	launchObsidian,
	openNote,
	typeText,
	waitForDataJson,
	wordDeltaFor,
} from "./harness";

test("fast file switching records words under the correct file", async () => {
	const obsidian = await launchObsidian();
	try {
		await createNote(obsidian.page, "note-a.md");
		await createNote(obsidian.page, "note-b.md");

		await openNote(obsidian.page, "note-a.md");
		await typeText(obsidian.page, "one two three");

		await openNote(obsidian.page, "note-b.md");
		await typeText(obsidian.page, "four five");

		await openNote(obsidian.page, "note-a.md");
		await typeText(obsidian.page, " six");

		const data = await waitForDataJson(
			obsidian.vault,
			(d) =>
				wordDeltaFor(d, "note-a.md") >= 4 &&
				wordDeltaFor(d, "note-b.md") >= 2,
		);
		expect(wordDeltaFor(data, "note-a.md")).toBe(4);
		expect(wordDeltaFor(data, "note-b.md")).toBe(2);
	} finally {
		await obsidian.stop();
	}
});
