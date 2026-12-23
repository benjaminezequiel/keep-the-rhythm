import { test, expect } from "@playwright/test";
import { launchObsidian } from "./harness";

test("slot settings menu picks a type directly", async () => {
	const obsidian = await launchObsidian();
	try {
		const page = obsidian.page;
		await page.evaluate(() =>
			(window as any).app.commands.executeCommandById(
				"keep-the-rhythm:open-keep-the-rhythm",
			),
		);
		await page.waitForSelector(".sideBarView .slot", { timeout: 30000 });

		const firstSlot = page.locator(".sideBarView .slot").first();
		// The Radix tooltip overlay intercepts Playwright clicks on the
		// icon button; a DOM click on the button itself is equivalent.
		await firstSlot
			.locator(".slot__buttons button")
			.first()
			.evaluate((el) => (el as HTMLElement).click());
		await page.waitForSelector(".slot__menu", { timeout: 10000 });

		// Default first slot is "Today"; pick "This Week" directly
		// instead of cycling through every type.
		await page.evaluate(() => {
			const item = Array.from(
				document.querySelectorAll('.slot__menu [role="menuitemradio"]'),
			).find((el) => el.textContent?.trim() === "This Week") as HTMLElement;
			item.click();
		});
		await expect(firstSlot.locator(".slot__label")).toHaveText("This Week", {
			timeout: 10000,
		});
	} finally {
		await obsidian.stop();
	}
});
