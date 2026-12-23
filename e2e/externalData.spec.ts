import { test } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import {
	createNote,
	dataJsonPath,
	launchObsidian,
	openNote,
	typeText,
	waitForDataJson,
	wordDeltaFor,
} from "./harness";

test("external data.json edits are merged into the running plugin", async () => {
	const handle = await launchObsidian();
	try {
		await createNote(handle.page, "note.md");
		await openNote(handle.page, "note.md");
		await typeText(handle.page, "one two");
		await waitForDataJson(handle.vault, (d) => wordDeltaFor(d, "note.md") === 2);

		// Simulate sync from another device: add a row this device never saw.
		const path = dataJsonPath(handle.vault);
		const data = JSON.parse(readFileSync(path, "utf8")) as {
			stats: { dailyActivity: Array<Record<string, unknown>> };
		};
		data.stats.dailyActivity.push({
			date: new Date().toISOString().slice(0, 10),
			filePath: "other.md",
			wordCountStart: 0,
			charCountStart: 0,
			changes: [{ timeKey: "09:00", w: 7, c: 35 }],
		});
		writeFileSync(path, JSON.stringify(data, null, 2));

		// The running plugin must pick it up without a restart.
		await handle.page.waitForFunction(
			() => {
				const plugin = (window as unknown as {
					app: {
						plugins: {
							plugins: Record<
								string,
								{ data?: { stats?: { dailyActivity?: Array<{ filePath: string }> } } }
							>;
						};
					};
				}).app.plugins.plugins["keep-the-rhythm"];
				return Boolean(
					plugin?.data?.stats?.dailyActivity?.some(
						(row) => row.filePath === "other.md",
					),
				);
			},
			undefined,
			{ timeout: 20000 },
		);
	} finally {
		await handle.stop();
	}
});
