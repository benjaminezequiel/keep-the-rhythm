import { test, expect } from "@playwright/test";
import {
	createNote,
	launchObsidian,
	openNote,
	typeText,
	waitForDataJson,
	wordDeltaFor,
} from "./harness";

/** Opens a note and switches it to preview mode, where Obsidian
 * processes ```ktr-* code blocks (openNote leaves source mode on). */
async function openInPreview(
	page: Awaited<ReturnType<typeof launchObsidian>>["page"],
	path: string,
): Promise<void> {
	await openNote(page, path);
	await page.evaluate(() =>
		(window as any).app.commands.executeCommandById(
			"markdown:toggle-preview",
		),
	);
	// Several leaves exist in the DOM (only the mod-active one is
	// visible), so wait for a preview inside the active leaf.
	await page.waitForSelector(".workspace-leaf.mod-active .markdown-preview-view", {
		state: "attached",
		timeout: 30000,
	});
}

/** Today's date as YYYY-MM-DD in local time, matching the plugin's
 * formatDate (moment, local). Used as the date line of the entries
 * block; the plugin's default dayStartHour is 0. */
function todayString(): string {
	const now = new Date();
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

test("ktr-heatmap code block renders heatmap cells", async () => {
	const obsidian = await launchObsidian();
	try {
		const page = obsidian.page;
		// An OPTIONS-only query: parseQueryToJSEP treats the first
		// all-caps line as the start of the options section, so there is
		// no filter and every cell matches. WEEKS 4 keeps the grid small
		// (28 cells) while still exercising the same rendering path.
		const content = ["```ktr-heatmap", "OPTIONS", "WEEKS 4", "```"].join(
			"\n",
		);
		await createNote(page, "heatmap.md", content);
		await openInPreview(page, "heatmap.md");

		const active = ".workspace-leaf.mod-active";
		await page.waitForSelector(`${active} .block-language-ktr-heatmap`, {
			state: "attached",
			timeout: 30000,
		});
		// Heatmap renders .heatmap-loading until its live query resolves,
		// then each day becomes a .heatmap-square div (HeatmapCell.tsx)
		// inside .heatmap-container.
		await page.waitForSelector(`${active} .heatmap-square`, {
			state: "attached",
			timeout: 30000,
		});
		// The source-mode embed lingers as a zero-width twin; count
		// only the visible preview copy.
		await expect(
			page.locator(`${active} .heatmap-container:visible .heatmap-square`),
		).toHaveCount(28, { timeout: 30000 });
	} finally {
		await obsidian.stop();
	}
});

test("ktr-entries code block lists today's entries for a file filter", async () => {
	const obsidian = await launchObsidian();
	try {
		const page = obsidian.page;

		await createNote(page, "source.md");
		await openNote(page, "source.md");
		await typeText(page, "one two");
		const data = await waitForDataJson(obsidian.vault, (d) =>
			wordDeltaFor(d, "source.md") >= 2,
		);
		expect(wordDeltaFor(data, "source.md")).toBe(2);

		// parseSource in codeBlocks.ts: a bare line is a date, and
		// `filePath includes "..."` adds a filter. With no date the
		// block would default to today; pin today's date explicitly.
		const content = [
			"```ktr-entries",
			todayString(),
			'filePath includes "source.md"',
			"```",
		].join("\n");
		await createNote(page, "entries.md", content);
		await openInPreview(page, "entries.md");

		const active = ".workspace-leaf.mod-active";
		await page.waitForSelector(`${active} .block-language-ktr-entries`, {
			state: "attached",
			timeout: 30000,
		});
		// Entries renders .todayEntries__section; each visible entry is
		// a .todayEntries__list-item showing the file name without
		// extension (.todayEntries__file-path) and the delta in
		// .todayEntries__word-count.
		// The source-mode embed of the block lingers as a zero-width
		// twin in the same leaf; only the preview copy is visible.
		const visible = (sel: string) =>
			page.locator(`${active} ${sel}:visible`).first();
		await expect(
			visible(".todayEntries__section .todayEntries__list-item"),
		).toBeVisible({ timeout: 30000 });
		await expect(visible(".todayEntries__file-path")).toHaveText("source", {
			timeout: 30000,
		});
		await expect(visible(".todayEntries__word-count")).toHaveText("+2", {
			timeout: 30000,
		});
	} finally {
		await obsidian.stop();
	}
});
