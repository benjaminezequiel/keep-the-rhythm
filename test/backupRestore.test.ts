import { describe, expect, it } from "@jest/globals";
import {
	isRestorableBackup,
	sortBackupPaths,
} from "@/core/backupRestore";

const valid = {
	schema: "0.2",
	settings: { dailyWritingGoal: 500 },
	stats: { dailyActivity: [] },
};

describe("isRestorableBackup", () => {
	it("accepts a current-schema backup", () => {
		expect(isRestorableBackup(valid)).toBe(true);
	});

	it("rejects other schemas and malformed shapes", () => {
		expect(isRestorableBackup({ ...valid, schema: "0.1" })).toBe(false);
		expect(isRestorableBackup({ schema: "0.2" })).toBe(false);
		expect(isRestorableBackup({ ...valid, stats: {} })).toBe(false);
		expect(isRestorableBackup(null)).toBe(false);
		expect(isRestorableBackup("backup")).toBe(false);
	});
});

describe("sortBackupPaths", () => {
	it("returns only backup files, newest first", () => {
		expect(
			sortBackupPaths([
				".keep-the-rhythm/backup-2026-12-19-0.2.json",
				".keep-the-rhythm/keep-me.txt",
				".keep-the-rhythm/backup-2026-12-22-0.2.json",
				".keep-the-rhythm/backup-2026-12-20-0.2.json",
			]),
		).toEqual([
			".keep-the-rhythm/backup-2026-12-22-0.2.json",
			".keep-the-rhythm/backup-2026-12-20-0.2.json",
			".keep-the-rhythm/backup-2026-12-19-0.2.json",
		]);
	});
});
