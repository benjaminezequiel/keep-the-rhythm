import { test, expect } from "@playwright/test";
import { launchObsidian } from "./harness";

test("dragging a slot reorders the sidebar slots", async () => {
	const obsidian = await launchObsidian();
	try {
		const page = obsidian.page;
		await page.evaluate(() =>
			(window as any).app.commands.executeCommandById(
				"keep-the-rhythm:open-keep-the-rhythm",
			),
		);
		await page.waitForSelector(".sideBarView .slot", { timeout: 30000 });
		const before = await page
			.locator(".sideBarView .slot__label")
			.allTextContents();
		expect(before.length).toBeGreaterThanOrEqual(2);

		const slots = page.locator(".sideBarView .slot");
		const firstBox = await slots.first().boundingBox();
		const secondBox = await slots.nth(1).boundingBox();
		if (!firstBox || !secondBox) throw new Error("slot bounds missing");

		// Real mouse drag: down on the first slot, move in steps past the
		// second (so the live reorder fires), then release.
		await page.mouse.move(firstBox.x + firstBox.width / 2, firstBox.y + 8);
		await page.mouse.down();
		await page.mouse.move(
			secondBox.x + secondBox.width / 2,
			secondBox.y + secondBox.height / 2,
			{ steps: 10 },
		);
		await page.mouse.up();

		await expect
			.poll(
				async () =>
					(
						await page
							.locator(".sideBarView .slot__label")
							.allTextContents()
					)[0],
				{ timeout: 10000 },
			)
			.toBe(before[1]);
	} finally {
		await obsidian.stop();
	}
});
