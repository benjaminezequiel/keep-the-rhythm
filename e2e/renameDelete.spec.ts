import { test, expect } from "@playwright/test";
import {
	createNote,
	launchObsidian,
	openNote,
	typeText,
	waitForDataJson,
	wordDeltaFor,
} from "./harness";

test("renaming a note moves its recorded words to the new path", async () => {
	const obsidian = await launchObsidian();
	try {
		await createNote(obsidian.page, "note.md");
		await openNote(obsidian.page, "note.md");
		await typeText(obsidian.page, "one two three");

		await waitForDataJson(obsidian.vault, (d) =>
			wordDeltaFor(d, "note.md") >= 3,
		);

		await obsidian.page.evaluate(async () => {
			const app = (window as any).app;
			const file = app.vault.getAbstractFileByPath("note.md");
			await app.vault.rename(file, "renamed.md");
		});

		const data = await waitForDataJson(obsidian.vault, (d) =>
			wordDeltaFor(d, "renamed.md") >= 3 &&
			wordDeltaFor(d, "note.md") === 0,
		);
		expect(wordDeltaFor(data, "renamed.md")).toBe(3);
		expect(wordDeltaFor(data, "note.md")).toBe(0);
	} finally {
		await obsidian.stop();
	}
});

test("deleting a note compensates its recorded words back to zero", async () => {
	const obsidian = await launchObsidian();
	try {
		await createNote(obsidian.page, "note.md");
		await openNote(obsidian.page, "note.md");
		await typeText(obsidian.page, "one two three");

		await waitForDataJson(obsidian.vault, (d) =>
			wordDeltaFor(d, "note.md") >= 3,
		);

		await obsidian.page.evaluate(async () => {
			const app = (window as any).app;
			const file = app.vault.getAbstractFileByPath("note.md");
			await app.vault.delete(file);
		});

		const data = await waitForDataJson(obsidian.vault, (d) =>
			wordDeltaFor(d, "note.md") === 0,
		);
		expect(wordDeltaFor(data, "note.md")).toBe(0);
	} finally {
		await obsidian.stop();
	}
});
