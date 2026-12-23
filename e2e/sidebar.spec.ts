import { test, expect } from "@playwright/test";
import {
	createNote,
	launchObsidian,
	openNote,
	typeText,
	waitForDataJson,
	wordDeltaFor,
} from "./harness";

test("sidebar slot shows the word count typed today", async () => {
	const obsidian = await launchObsidian();
	try {
		const page = obsidian.page;

		// Open the sidebar in the right leaf. The command id is
		// "<plugin id>:<command id>" and PluginView renders the
		// .sideBarView root once mounted.
		const opened = await page.evaluate(() =>
			(window as any).app.commands.executeCommandById(
				"keep-the-rhythm:open-keep-the-rhythm",
			),
		);
		expect(opened).toBe(true);
		await page.waitForFunction(
			() => Boolean(document.querySelector(".sideBarView")),
			undefined,
			{ timeout: 30000 },
		);

		await createNote(page, "note.md");
		await openNote(page, "note.md");
		await typeText(page, "one two three");

		const data = await waitForDataJson(obsidian.vault, (d) =>
			wordDeltaFor(d, "note.md") >= 3,
		);
		expect(wordDeltaFor(data, "note.md")).toBe(3);

		// Each Slot renders its current value in .slot__value (see
		// Slot.tsx). The first default slot is CURRENT_DAY in words, so
		// after REFRESH_TODAY fires it must read exactly "3". Poll for
		// any slot value equal to "3" rather than sleeping, then assert
		// the first slot as well.
		await page.waitForFunction(
			() =>
				Array.from(document.querySelectorAll(".sideBarView .slot__value"))
					.map((el) => el.textContent?.trim())
					.includes("3"),
			undefined,
			{ timeout: 30000 },
		);
		await expect(
			page.locator(".sideBarView .slot__value").first(),
		).toHaveText("3", { timeout: 30000 });
	} finally {
		await obsidian.stop();
	}
});
