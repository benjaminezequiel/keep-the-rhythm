import { expect, test } from "@playwright/test";
import { createNote, launchObsidian, openNote } from "./harness";

/** #68: START_DATE must be the first cell, also west of Greenwich. */
test("a heatmap with START_DATE begins on that day", async () => {
	const previous = process.env.TZ;
	process.env.TZ = "America/Sao_Paulo"; // inherited by Obsidian
	const obsidian = await launchObsidian();
	try {
		const page = obsidian.page;
		await createNote(
			page,
			"year.md",
			"```ktr-heatmap\nOPTIONS\nSTART_DATE 2025-01-01\nWEEKS 4\n```\n",
		);
		await openNote(page, "year.md");
		await page.evaluate(() =>
			(window as any).app.commands.executeCommandById(
				"markdown:toggle-preview",
			),
		);
		const block = page.locator(
			".workspace-leaf.mod-active .markdown-preview-view .heatmap-container",
		);
		await expect(block.locator(".heatmap-square")).toHaveCount(4 * 7);
		await expect(block.locator(".week-day-label").first()).toHaveText("Wed");
		await expect(block.locator(".month-label").first()).toHaveText("Jan");
		await block.locator(".heatmap-square").first().hover({ force: true });
		await expect(page.locator(".tooltip-content").first()).toContainText(
			"2025-01-01",
		);
	} finally {
		await obsidian.stop();
		if (previous === undefined) delete process.env.TZ;
		else process.env.TZ = previous;
	}
});
