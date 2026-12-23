import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import { TFile, type Vault } from "obsidian";
import {
	getWholeVaultCount,
	noteVaultCountEdit,
} from "../src/db/queries";
import { state } from "../src/core/pluginState";
import { DEFAULT_SETTINGS, Unit, type Language } from "../src/defs/types";

function makeFile(path: string): TFile {
	const file = new TFile();
	file.path = path;
	file.name = path;
	file.basename = path.replace(".md", "");
	file.extension = "md";
	return file;
}

describe("1.6 getWholeVaultCount shares one in-flight scan", () => {
	beforeEach(() => {
		state.setPlugin({
			data: {
				settings: { ...DEFAULT_SETTINGS },
				stats: { dailyActivity: [] },
			},
		} as never);
	});
	afterEach(() => {
		// reset cached totals for the next test
		const stats = state.plugin.data.stats as {
			wholeVaultWordCount?: number;
			wholeVaultCharCount?: number;
		};
		stats.wholeVaultWordCount = undefined;
		stats.wholeVaultCharCount = undefined;
	});

	it("three simultaneous callers read every file once, not three times", async () => {
		const files = [makeFile("a.md"), makeFile("b.md"), makeFile("c.md")];
		let reads = 0;
		const vault = {
			getMarkdownFiles: () => files,
			getFiles: () => files,
			cachedRead: async () => {
				reads++;
				return "one two three";
			},
		} as unknown as Vault;

		const [words, chars, again] = await Promise.all([
			getWholeVaultCount(Unit.WORD, vault, ["LATIN"] as Language[]),
			getWholeVaultCount(Unit.CHAR, vault, ["LATIN"] as Language[]),
			getWholeVaultCount(Unit.WORD, vault, ["LATIN"] as Language[]),
		]);

		expect(reads).toBe(3);
		expect(words).toBe(9);
		expect(chars).toBe(39);
		expect(again).toBe(9);
	});

	it("counts edits made to already-read files during the scan, not edits to unread files", async () => {
		const files = Array.from({ length: 26 }, (_, i) =>
			makeFile(`f${String(i + 1).padStart(2, "0")}.md`),
		);
		let reads = 0;
		let release!: () => void;
		const vault = {
			getMarkdownFiles: () => files,
			getFiles: () => files,
			cachedRead: async (f: TFile) => {
				reads++;
				if (f.path === "f26.md") {
					await new Promise<void>((resolve) => {
						release = resolve;
					});
				}
				return "one";
			},
		} as unknown as Vault;

		const pending = getWholeVaultCount(Unit.WORD, vault, ["LATIN"] as Language[]);
		// Wait until the first 25 files have been read (yield point reached).
		for (let i = 0; i < 1000 && typeof release !== "function"; i++) {
			await new Promise((r) => setImmediate(r));
		}
		expect(reads).toBe(26);
		// Edit to an already-read file must be reconciled into the total;
		// edit to the not-yet-read file must not be double-counted.
		noteVaultCountEdit("f01.md", 1, 3);
		noteVaultCountEdit("f26.md", 5, 25);
		release();
		expect(await pending).toBe(27);
		const stats = state.plugin.data.stats as unknown as Record<string, number>;
		expect(stats.wholeVaultCharCount).toBe(81);
	});

	it("a caller arriving mid-scan shares the in-flight scan", async () => {
		const files = Array.from({ length: 26 }, (_, i) =>
			makeFile(`f${String(i + 1).padStart(2, "0")}.md`),
		);
		let reads = 0;
		let release!: () => void;
		const vault = {
			getMarkdownFiles: () => files,
			getFiles: () => files,
			cachedRead: async (f: TFile) => {
				reads++;
				if (f.path === "f26.md") {
					await new Promise<void>((resolve) => {
						release = resolve;
					});
				}
				return "one two";
			},
		} as unknown as Vault;

		const first = getWholeVaultCount(Unit.WORD, vault, ["LATIN"] as Language[]);
		for (let i = 0; i < 1000 && typeof release !== "function"; i++) {
			await new Promise((r) => setImmediate(r));
		}
		const second = getWholeVaultCount(Unit.CHAR, vault, ["LATIN"] as Language[]);
		release();
		expect(await first).toBe(52);
		expect(await second).toBe(182);
		expect(reads).toBe(26);
	});

	it("does not rescan when cached totals exist", async () => {
		const vault = {
			getMarkdownFiles: () => [makeFile("a.md")],
			getFiles: () => [],
			cachedRead: async () => {
				throw new Error("must not rescan");
			},
		} as unknown as Vault;
		const stats = state.plugin.data.stats as unknown as Record<string, number>;
		stats.wholeVaultWordCount = 42;
		stats.wholeVaultCharCount = 210;
		expect(await getWholeVaultCount(Unit.WORD, vault, ["LATIN"])).toBe(42);
	});
});
