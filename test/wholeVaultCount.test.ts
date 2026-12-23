import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import { TFile, type Vault } from "obsidian";
import { getWholeVaultCount } from "../src/db/queries";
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
		(state.plugin.data.stats as { wholeVaultWordCount?: number }).wholeVaultWordCount =
			undefined;
	});

	it("three simultaneous callers read every file once, not three times", async () => {
		const files = [makeFile("a.md"), makeFile("b.md"), makeFile("c.md")];
		let reads = 0;
		const vault = {
			getMarkdownFiles: () => files,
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

	it("does not rescan when cached totals exist", async () => {
		const vault = {
			getMarkdownFiles: () => [makeFile("a.md")],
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
