import { expect, test } from "@playwright/test";
import { launchObsidian } from "./harness";

/** #123: a daily note opened from the heatmap must use the template. */
test("clicking a heatmap cell applies the daily note template", async () => {
	const obsidian = await launchObsidian();
	try {
		const page = obsidian.page;
		await page.evaluate(async () => {
			const app = (window as any).app;
			const daily = app.internalPlugins.getPluginById("daily-notes");
			if (!daily.enabled) await daily.enable();
			await app.vault.createFolder("templates");
			await app.vault.create(
				"templates/day.md",
				"# {{title}}\n{{date:YYYY/MM/DD}}\n",
			);
			daily.instance.options.template = "templates/day";
			app.commands.executeCommandById(
				"keep-the-rhythm:open-keep-the-rhythm",
			);
		});
		const cells = page.locator(".heatmap-square");
		await cells.nth(300).waitFor({ state: "attached" });
		await cells.nth(300).evaluate((el) => (el as HTMLElement).click());
		const active = () =>
			page.evaluate(async () => {
				const { workspace, vault } = (window as any).app;
				const file = workspace.getActiveFile();
				return file
					? { name: file.basename, text: await vault.read(file) }
					: null;
			});
		await expect.poll(active).toBeTruthy();
		const { name, text } = (await active())!;
		expect(name).toMatch(/^\d{4}-\d{2}-\d{2}$/);
		expect(text).toBe(`# ${name}\n${name.replace(/-/g, "/")}\n`);
	} finally {
		await obsidian.stop();
	}
});
