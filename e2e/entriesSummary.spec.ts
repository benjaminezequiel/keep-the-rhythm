import { expect, test } from "@playwright/test";
import { createNote, launchObsidian, openNote, typeText, waitForDataJson, wordDeltaFor } from "./harness";

/** #47: a block for a specific day starts with that day's totals. */
test("a dated entries block shows the day's totals", async () => {
	const obsidian = await launchObsidian();
	try {
		const page = obsidian.page;
		await createNote(page, "a.md");
		await openNote(page, "a.md");
		await typeText(page, "one two three");
		await waitForDataJson(
			obsidian.vault,
			(d) => wordDeltaFor(d, "a.md") === 3,
		);
		const today = await page.evaluate(() =>
			(window as any).moment().format("YYYY-MM-DD"),
		);
		await createNote(
			page,
			"day.md",
			`\`\`\`ktr-entries\n${today}\nfilePath includes "a.md"\n\`\`\`\n`,
		);
		await openNote(page, "day.md");
		await page.evaluate(() =>
			(window as any).app.commands.executeCommandById(
				"markdown:toggle-preview",
			),
		);
		await expect(
			page.locator(
				".workspace-leaf.mod-active .markdown-preview-view .todayEntries__summary",
			),
		).toHaveText("3 words in 1 note");
	} finally {
		await obsidian.stop();
	}
});
