import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import { TFile, type Editor, type MarkdownFileInfo } from "obsidian";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { state } from "../src/core/pluginState";
import {
	handleEditorChange,
	handleVaultCreate,
	handleVaultModify,
	flushNow,
} from "../src/core/events";
import { invalidateAll } from "../src/core/activityTracker";
import { DEFAULT_SETTINGS, Unit } from "../src/defs/types";
import { sumTimeEntries } from "../src/utils/utils";
import type KeepTheRhythm from "../src/main";

function makeFile(path: string): TFile {
	const file = new TFile();
	file.path = path;
	file.name = path;
	file.basename = path.replace(".md", "");
	file.extension = "md";
	return file;
}

const editor = (content: string) =>
	({ getValue: () => content }) as unknown as Editor;
const infoFor = (file: TFile) => ({ file }) as unknown as MarkdownFileInfo;

describe("80/66/73 external file changes", () => {
	const contents: Record<string, string> = {};
	const files: Record<string, TFile> = {};
	beforeEach(async () => {
		contents["tracked.md"] = "one";
		files["tracked.md"] = makeFile("tracked.md");
		files["created.md"] = makeFile("created.md");
		state.setPlugin({
			app: {
				vault: {
					adapter: { getResourcePath: () => "obsidian://vault" },
					read: async (f: unknown) =>
						f instanceof TFile ? (contents[f.path] ?? "") : "",
					cachedRead: async (f: unknown) =>
						f instanceof TFile ? (contents[f.path] ?? "") : "",
				},
				workspace: { getActiveFile: () => files["tracked.md"] },
			},
			data: {
				schema: "0.2",
				settings: { ...DEFAULT_SETTINGS },
				stats: { dailyActivity: [], daysWithCompletedGoal: [] },
			},
			updateCurrentStreak: async () => undefined,
			quietSave: () => undefined,
		} as unknown as KeepTheRhythm);
		await initDatabase();
	});
	afterEach(async () => {
		invalidateAll();
		closeDB();
	});

	async function totalFor(path: string): Promise<number> {
		const rows = await getDB()
			.dailyActivity.where("[date+filePath]")
			.equals([state.today, path])
			.toArray();
		return rows.reduce(
			(sum, row) => sum + sumTimeEntries(row, Unit.WORD, true),
			0,
		);
	}

	it("a vault modify of a tracked file records the external delta", async () => {
		await handleEditorChange(
			editor("one"),
			infoFor(files["tracked.md"]),
			state.plugin,
		);
		contents["tracked.md"] = "one two three";
		await handleVaultModify(files["tracked.md"]);
		await flushNow();
		expect(await totalFor("tracked.md")).toBe(2);
	});

	it("a vault create records the file's initial content", async () => {
		contents["created.md"] = "one two";
		await handleVaultCreate(files["created.md"]);
		await flushNow();
		expect(await totalFor("created.md")).toBe(2);
	});
});
