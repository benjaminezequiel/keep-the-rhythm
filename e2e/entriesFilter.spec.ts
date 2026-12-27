import { test, expect } from "@playwright/test";
import { launchObsidian, waitForDataJson } from "./harness";

test("the heatmap day filter of the entries survives a reload", async () => {
	const obsidian = await launchObsidian();
	try {
		const { page } = obsidian;
		const openSidebar = () =>
			page.evaluate(() =>
				(window as any).app.commands.executeCommandById(
					"keep-the-rhythm:open-keep-the-rhythm",
				),
			);
		const toggle = page.locator(
			".sideBarView .todayEntries__heatmap-filter",
		);
		await openSidebar();
		await expect(toggle).toHaveAttribute("aria-pressed", "false");
		// The buttons only show while pointing at the header.
		await page.locator(".sideBarView .todayEntries__header").hover();
		await toggle.click();
		await expect(toggle).toHaveAttribute("aria-pressed", "true");
		await waitForDataJson(
			obsidian.vault,
			(d) =>
				(d as any).settings?.sidebarConfig
					?.filterEntriesByHeatmapDay === true,
		);

		await page.evaluate(async () => {
			const { plugins } = (window as any).app;
			await plugins.disablePlugin("keep-the-rhythm");
			await plugins.enablePlugin("keep-the-rhythm");
		});
		await openSidebar();
		await expect(toggle).toHaveAttribute("aria-pressed", "true");
	} finally {
		await obsidian.stop();
	}
});
