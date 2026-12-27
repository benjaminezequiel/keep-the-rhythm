import { expect, test } from "@playwright/test";
import { createNote, launchObsidian, openNote, typeText, waitForDataJson, wordDeltaFor } from "./harness";

/** #89: Kanban edits one card in an editor that names the whole board as
 * its file, then saves the board. */
test("editing a card counts the change, not the card against the board", async () => {
	const obsidian = await launchObsidian();
	try {
		const page = obsidian.page;
		const board = "card one has words\n\ncard two has more words\n";
		await createNote(page, "board.md", board);
		await openNote(page, "board.md");
		await waitForDataJson(
			obsidian.vault,
			(d) => wordDeltaFor(d, "board.md") === 9,
		);
		await page.evaluate(async (board) => {
			const app = (window as any).app;
			const file = app.vault.getFileByPath("board.md");
			const editor = { getValue: () => "card one has new words" };
			app.workspace.trigger("editor-change", editor, { file, editor });
			await app.vault.modify(file, board.replace("has words", "has new words"));
		}, board);
		await page.waitForTimeout(500);
		// Typing in a normal tab is still counted.
		await createNote(page, "note.md");
		await openNote(page, "note.md");
		await typeText(page, "one two three");
		const data = await waitForDataJson(
			obsidian.vault,
			(d) => wordDeltaFor(d, "note.md") === 3,
		);
		expect(wordDeltaFor(data, "board.md")).toBe(10);
	} finally {
		await obsidian.stop();
	}
});
