import type { PluginData } from "@/defs/types";
import { parseBackupDate } from "./backups";

/** A backup is restorable only when it carries the current schema and
 * the settings/stats shape the plugin loads on startup. */
export function isRestorableBackup(data: unknown): data is PluginData {
	if (typeof data !== "object" || data === null) return false;
	const candidate = data as Partial<PluginData>;
	return (
		candidate.schema === "0.2" &&
		typeof candidate.settings === "object" &&
		candidate.settings !== null &&
		Array.isArray(candidate.stats?.dailyActivity)
	);
}

/** Backup paths only, newest first (same-day ties by file name). */
export function sortBackupPaths(paths: string[]): string[] {
	return paths
		.map((path) => ({ path, date: parseBackupDate(path) }))
		.filter(
			(entry): entry is { path: string; date: string } =>
				entry.date !== null,
		)
		.sort((a, b) =>
			b.date === a.date ? b.path.localeCompare(a.path) : b.date.localeCompare(a.date),
		)
		.map((entry) => entry.path);
}
