import { test, expect } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
	createNote,
	launchObsidian,
	waitForDataJson,
	wordDeltaFor,
} from "./harness";

test("existing notes are not counted as written today on startup", async () => {
	const first = await launchObsidian();
	// Let Obsidian save that plugins are enabled. Otherwise the next launch
	// loads the plugin after the vault, which hides the bug.
	await first.page.waitForTimeout(10000);
	await first.stop();
	for (let i = 0; i < 200; i++) {
		writeFileSync(join(first.vault, `old${i}.md`), "word ".repeat(100));
	}

	const second = await launchObsidian({
		reuse: { userDataDir: first.userDataDir, vault: first.vault },
	});
	try {
		await second.page.waitForTimeout(8000);
		await createNote(second.page, "fresh.md", "one two three");
		const data = await waitForDataJson(
			second.vault,
			(d) => wordDeltaFor(d, "fresh.md") >= 3,
		);
		expect(wordDeltaFor(data, "fresh.md")).toBe(3);
		const rows = data.stats?.dailyActivity ?? [];
		expect(rows.filter((r) => r.filePath.startsWith("old"))).toEqual([]);
	} finally {
		await second.stop();
	}
});
