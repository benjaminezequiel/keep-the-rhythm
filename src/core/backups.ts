const BACKUP_NAME_PATTERN =
	/^backup-(\d{4})-(\d{2})-(\d{2})(?:-[\w\d.]+)?\.json$/;

/** Returns the YYYY-MM-DD date encoded in a backup file name, or null
 * when the name is not a valid backup file. */
export function parseBackupDate(path: string): string | null {
	const fileName = path.split("/").pop();
	if (!fileName) return null;
	const match = BACKUP_NAME_PATTERN.exec(fileName);
	if (!match) return null;
	const [, year, month, day] = match;
	const date = new Date(Number(year), Number(month) - 1, Number(day));
	if (
		date.getFullYear() !== Number(year) ||
		date.getMonth() !== Number(month) - 1 ||
		date.getDate() !== Number(day)
	) {
		return null;
	}
	return `${year}-${month}-${day}`;
}

/** Returns the backup paths that should be deleted to keep only the
 * newest `maxBackups` backups. Non-backup files are never returned;
 * same-day ties keep the lexicographically newest file name. */
export function planBackupPrune(
	paths: string[],
	maxBackups: number,
): string[] {
	if (!Number.isFinite(maxBackups) || maxBackups < 0) return [];
	const backups = paths
		.map((path) => ({ path, date: parseBackupDate(path) }))
		.filter(
			(entry): entry is { path: string; date: string } =>
				entry.date !== null,
		)
		.sort((a, b) =>
			b.date === a.date ? b.path.localeCompare(a.path) : b.date.localeCompare(a.date),
		);
	return backups.slice(Math.max(maxBackups, 0)).map((entry) => entry.path);
}
