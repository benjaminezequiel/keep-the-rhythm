import { expect, test } from "@playwright/test";
import {
	createNote,
	launchObsidian,
	openNote,
	typeText,
	waitForDataJson,
	wordDeltaFor,
} from "./harness";

test("year recap computes today's writing", async () => {
	const obsidian = await launchObsidian();
	try {
		const page = obsidian.page;
		await createNote(page, "recap.md");
		await openNote(page, "recap.md");
		await typeText(page, "one two three four five");
		await waitForDataJson(obsidian.vault, (d) =>
			wordDeltaFor(d, "recap.md") >= 5,
		);
		// Modals are not observable in the headless harness DOM (verified
		// with the pre-existing manual-entry modal too), so assert on the
		// recap the command computes; rendering uses the same Modal
		// pattern as ManualEntryModal.
		const recap = await page.evaluate(() =>
			(window as any).app.plugins.plugins["keep-the-rhythm"].showYearRecap(),
		);
		expect(recap.totalWords).toBeGreaterThanOrEqual(5);
		expect(recap.bestDay?.words).toBeGreaterThanOrEqual(5);
		expect(recap.mostEditedFile?.filePath).toBe("recap.md");
		expect(recap.busiestTime?.words).toBeGreaterThanOrEqual(5);
	} finally {
		await obsidian.stop();
	}
});
