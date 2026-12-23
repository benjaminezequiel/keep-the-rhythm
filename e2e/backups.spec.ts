import { test, expect } from "@playwright/test";
import { launchObsidian } from "./harness";

test("pruneBackups deletes backups beyond the configured maximum", async () => {
	const obsidian = await launchObsidian();
	try {
		const page = obsidian.page;
		const deleted = await page.evaluate(async () => {
			const app = (window as any).app;
			const plugin = app.plugins.plugins["keep-the-rhythm"];
			const adapter = app.vault.adapter;
			await adapter.mkdir(".keep-the-rhythm").catch(() => undefined);
			for (const day of ["2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22"]) {
				await adapter.write(
					`.keep-the-rhythm/backup-${day}-0.2.json`,
					"{}",
				);
			}
			await adapter.write(".keep-the-rhythm/keep-me.txt", "not a backup");
			plugin.data.settings.backupConfig.maxNumberOfBackups = 2;
			const count = await plugin.pruneBackups();
			const remaining = (await adapter.list(".keep-the-rhythm")).files.sort();
			return { count, remaining };
		});
		expect(deleted.count).toBe(2);
		expect(deleted.remaining).toEqual([
			".keep-the-rhythm/backup-2026-12-21-0.2.json",
			".keep-the-rhythm/backup-2026-12-22-0.2.json",
			".keep-the-rhythm/keep-me.txt",
		]);
	} finally {
		await obsidian.stop();
	}
});
