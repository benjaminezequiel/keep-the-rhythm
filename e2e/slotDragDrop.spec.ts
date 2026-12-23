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

		const fire = (index: number, type: string) =>
			page.evaluate(
				({ index, type }) => {
					const wrappers = Array.from<HTMLElement>(
						document.querySelectorAll(".sideBarView .slot__list > div"),
					);
					wrappers[index].dispatchEvent(
						new DragEvent(type, { bubbles: true, cancelable: true }),
					);
				},
				{ index, type },
			);
		await fire(0, "dragstart");
		// Let React commit the dragFrom state before the drop lands.
		await page.waitForTimeout(300);
		await fire(1, "dragover");
		await fire(1, "drop");

		await expect
			.poll(
				async () =>
					(await page.locator(".sideBarView .slot__label").allTextContents())[0],
				{ timeout: 10000 },
			)
			.toBe(before[1]);
	} finally {
		await obsidian.stop();
	}
});
