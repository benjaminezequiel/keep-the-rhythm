import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { dataJsonPath, launchObsidian } from "./harness";

test("restoreFromBackup replaces current data with the backup", async () => {
	const obsidian = await launchObsidian();
	try {
		const page = obsidian.page;
		const result = await page.evaluate(async () => {
			const app = (window as any).app;
			const plugin = app.plugins.plugins["keep-the-rhythm"];
			const adapter = app.vault.adapter;
			await adapter.mkdir(".keep-the-rhythm").catch(() => undefined);
			await adapter.write(".keep-the-rhythm/backup-2026-12-01-0.2.json", JSON.stringify({
				schema: "0.2",
				settings: { ...plugin.data.settings, dailyWritingGoal: 777 },
				stats: {
					dailyActivity: [
						{
							date: "2026-12-01",
							filePath: "restored.md",
							wordCountStart: 0,
							charCountStart: 0,
							changes: [{ timeKey: "09:00", w: 42, c: 210 }],
						},
					],
				},
			}));
			const ok = await plugin.restoreFromBackup(
				".keep-the-rhythm/backup-2026-12-01-0.2.json",
			);
			return {
				ok,
				goal: plugin.data.settings.dailyWritingGoal,
				rows: plugin.data.stats.dailyActivity.length,
			};
		});
		expect(result).toEqual({ ok: true, goal: 777, rows: 1 });
		const onDisk = JSON.parse(readFileSync(dataJsonPath(obsidian.vault), "utf8"));
		expect(onDisk.settings.dailyWritingGoal).toBe(777);
	} finally {
		await obsidian.stop();
	}
});
