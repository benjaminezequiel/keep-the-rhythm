import { describe, expect, it } from "@jest/globals";
import { planBackupPrune, parseBackupDate } from "@/core/backups";

describe("parseBackupDate", () => {
	it("parses a backup file name with schema suffix", () => {
		expect(parseBackupDate("backup-2026-12-20-0.2.json")).toBe("2026-12-20");
	});

	it("parses a backup file name without schema suffix", () => {
		expect(parseBackupDate("backup-2026-01-05.json")).toBe("2026-01-05");
	});

	it("rejects non-backup and malformed names", () => {
		expect(parseBackupDate("data.json")).toBeNull();
		expect(parseBackupDate("backup-2026-13-40.json")).toBeNull();
		expect(parseBackupDate("backup-yesterday.json")).toBeNull();
		expect(parseBackupDate("notes/backup-2026-12-20.json")).toBe(
			"2026-12-20",
		);
	});
});

describe("planBackupPrune", () => {
	const files = [
		".keep-the-rhythm/backup-2026-12-22-0.2.json",
		".keep-the-rhythm/backup-2026-12-21-0.2.json",
		".keep-the-rhythm/backup-2026-12-20-0.2.json",
		".keep-the-rhythm/backup-2026-12-19-0.2.json",
	];

	it("keeps only the newest maxBackups", () => {
		expect(planBackupPrune(files, 2)).toEqual([
			".keep-the-rhythm/backup-2026-12-20-0.2.json",
			".keep-the-rhythm/backup-2026-12-19-0.2.json",
		]);
	});

	it("keeps everything when under the limit", () => {
		expect(planBackupPrune(files, 10)).toEqual([]);
	});

	it("deletes nothing when maxBackups is negative or non-finite", () => {
		expect(planBackupPrune(files, -1)).toEqual([]);
		expect(planBackupPrune(files, Number.NaN)).toEqual([]);
	});

	it("never plans deletion of non-backup files", () => {
		expect(
			planBackupPrune(
				[...files, ".keep-the-rhythm/keep-me.txt", ".keep-the-rhythm/other.json"],
				1,
			),
		).toEqual([
			".keep-the-rhythm/backup-2026-12-21-0.2.json",
			".keep-the-rhythm/backup-2026-12-20-0.2.json",
			".keep-the-rhythm/backup-2026-12-19-0.2.json",
		]);
	});

	it("breaks same-day ties by file name, newest name first", () => {
		const sameDay = [
			".keep-the-rhythm/backup-2026-12-22-0.1.json",
			".keep-the-rhythm/backup-2026-12-22-0.2.json",
			".keep-the-rhythm/backup-2026-12-21-0.2.json",
		];
		expect(planBackupPrune(sameDay, 1)).toEqual([
			".keep-the-rhythm/backup-2026-12-22-0.1.json",
			".keep-the-rhythm/backup-2026-12-21-0.2.json",
		]);
	});
});
