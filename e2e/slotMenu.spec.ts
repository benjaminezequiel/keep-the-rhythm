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
		const slotHeightBefore = await firstSlot.evaluate(
			(el) => (el as HTMLElement).getBoundingClientRect().height,
		);
		await firstSlot
			.locator(".slot__buttons button")
			.first()
			.evaluate((el) => (el as HTMLElement).click());
		await page.waitForSelector(".slot__menu", { timeout: 10000 });

		// The buttons are hover-only by default, but must stay visible
		// (and clickable) while the menu is open: the menu lives in a
		// portal, so hovering it leaves the slot.
		await page.waitForFunction(
			() => {
				const buttons = document.querySelector(
					".sideBarView .slot .slot__buttons",
				)!;
				return (
					getComputedStyle(buttons).opacity === "1" &&
					buttons.getBoundingClientRect().width > 0
				);
			},
			undefined,
			{ timeout: 5000 },
		);

		// The menu floats in a portal on document.body: it must not be a
		// child of the slot (where overflow:hidden would clip it) and
		// opening it must not change the slot's height.
		const menuInfo = await page.evaluate(() => {
			const menu = document.querySelector(".slot__menu")!;
			const slot = document.querySelector(".sideBarView .slot")!;
			const rect = menu.getBoundingClientRect();
			return {
				insideSlot: slot.contains(menu),
				position: getComputedStyle(menu).position,
				width: rect.width,
				height: rect.height,
			};
		});
		expect(menuInfo.insideSlot).toBe(false);
		expect(menuInfo.position).toBe("fixed");
		expect(menuInfo.width).toBeGreaterThan(0);
		expect(menuInfo.height).toBeGreaterThan(0);
		const slotHeightAfter = await firstSlot.evaluate(
			(el) => (el as HTMLElement).getBoundingClientRect().height,
		);
		expect(slotHeightAfter).toBe(slotHeightBefore);

		// Unit and calculation are side-by-side segmented toggles, with
		// the selected option highlighted (default unit is Words).
		const unitToggle = await page.evaluate(() => {
			const options = Array.from(
				document.querySelectorAll(
					'.slot__menu-toggle[aria-label="Unit"] .slot__menu-toggle-option',
				),
			);
			return options.map((el) => {
				const rect = (el as HTMLElement).getBoundingClientRect();
				return {
					label: el.textContent?.trim(),
					top: rect.top,
					left: rect.left,
					active: el.classList.contains("is-active"),
				};
			});
		});
		expect(unitToggle).toHaveLength(2);
		expect(Math.abs(unitToggle[0].top - unitToggle[1].top)).toBeLessThan(1);
		expect(unitToggle[1].left).toBeGreaterThan(unitToggle[0].left);
		expect(unitToggle[0]).toMatchObject({ label: "Words", active: true });
		expect(unitToggle[1]).toMatchObject({
			label: "Characters",
			active: false,
		});

		// Default first slot is "Today"; pick "This Week" directly
		// instead of cycling through every type.
		await page.evaluate(() => {
			const item = Array.from(
				document.querySelectorAll('.slot__menu [role="menuitemradio"]'),
			).find(
				(el) => el.textContent?.trim() === "This Week",
			) as HTMLElement;
			item.click();
		});
		await expect(firstSlot.locator(".slot__label")).toHaveText(
			"This Week",
			{
				timeout: 10000,
			},
		);
	} finally {
		await obsidian.stop();
	}
});
