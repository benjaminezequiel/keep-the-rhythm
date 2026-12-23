import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import { TFile, type Editor, type MarkdownFileInfo } from "obsidian";
import { initDatabase, closeDB, getDB } from "../src/db/db";
import { effectiveToday, state } from "../src/core/pluginState";
import { handleEditorChange, flushNow } from "../src/core/events";
import { invalidateAll } from "../src/core/activityTracker";
import { DEFAULT_SETTINGS, deepMergeSettings } from "../src/defs/types";
import { formatDate, shiftedDate } from "../src/utils/dateUtils";
import { isPathExcluded, parseExcludedPatterns } from "../src/core/pathExclusion";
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

function setPlugin(settings: Record<string, unknown>) {
	state.setPlugin({
		app: {
			vault: {
				adapter: { getResourcePath: () => "obsidian://vault" },
				read: async () => "",
				cachedRead: async () => "",
			},
			workspace: { getActiveFile: () => null },
		},
		data: {
			schema: "0.2",
			settings: { ...DEFAULT_SETTINGS, ...settings },
			stats: { dailyActivity: [], daysWithCompletedGoal: [] },
		},
		updateCurrentStreak: async () => undefined,
		quietSave: () => undefined,
	} as unknown as KeepTheRhythm);
}

describe("7 dayStartHour", () => {
	it("shiftedDate is identity at hour 0 and shifts back otherwise", () => {
		const at2am = new Date(2026, 11, 22, 2, 0, 0);
		expect(formatDate(shiftedDate(at2am, 0))).toBe("2026-12-22");
		expect(formatDate(shiftedDate(at2am, 4))).toBe("2026-12-21");
		const at5am = new Date(2026, 11, 22, 5, 0, 0);
		expect(formatDate(shiftedDate(at5am, 4))).toBe("2026-12-22");
	});

	it("effectiveToday honours dayStartHour from settings", () => {
		const RealDate = window.Date;
		const fixed = new RealDate(2026, 11, 22, 2, 0, 0);
		class StubDate extends RealDate {
			constructor(...args: [number] | []) {
				if (args.length) super(args[0]);
				else super(fixed.getTime());
			}
			static now() {
				return fixed.getTime();
			}
		}
		window.Date = StubDate as DateConstructor;
		try {
			setPlugin({ dayStartHour: 0 });
			expect(effectiveToday()).toBe("2026-12-22");
			setPlugin({ dayStartHour: 4 });
			expect(effectiveToday()).toBe("2026-12-21");
			fixed.setHours(5, 0, 0, 0);
			expect(effectiveToday()).toBe("2026-12-22");
		} finally {
			window.Date = RealDate;
		}
	});
});

describe("7 excludedPaths", () => {
	it("parses one regex per line and ignores invalid ones", () => {
		const patterns = parseExcludedPatterns(
			"^journal/.*\n\n  [invalid(  \n^\\.git/.*\n",
		);
		expect(patterns).toHaveLength(2);
		expect(isPathExcluded("journal/2026.md", patterns)).toBe(true);
		expect(isPathExcluded(".git/config", patterns)).toBe(true);
		expect(isPathExcluded("notes/a.md", patterns)).toBe(false);
		expect(parseExcludedPatterns("")).toEqual([]);
		expect(parseExcludedPatterns(undefined)).toEqual([]);
	});

	beforeEach(async () => {
		setPlugin({ excludedPaths: "^excluded/.*\n" });
		await initDatabase();
	});
	afterEach(async () => {
		invalidateAll();
		closeDB();
	});

	it("handleEditorChange ignores excluded files and tracks others", async () => {
		const excluded = makeFile("excluded/a.md");
		const kept = makeFile("notes/a.md");
		await handleEditorChange(editor("one two"), infoFor(excluded), state.plugin);
		await handleEditorChange(editor("one two"), infoFor(kept), state.plugin);
		await flushNow();
		const date = state.today;
		expect(
			await getDB()
				.dailyActivity.where("[date+filePath]")
				.equals([date, "excluded/a.md"])
				.toArray(),
		).toEqual([]);
		expect(
			await getDB()
				.dailyActivity.where("[date+filePath]")
				.equals([date, "notes/a.md"])
				.toArray(),
		).toHaveLength(1);
	});
});

describe("7 new settings default via deepMergeSettings", () => {
	it("old data.json without the new fields gets behaviour-preserving defaults", () => {
		const merged = deepMergeSettings({ dailyWritingGoal: 42 });
		expect(merged.dailyWritingGoal).toBe(42);
		expect(merged.dayStartHour).toBe(0);
		expect(merged.excludedPaths).toBe("");
	});
});
