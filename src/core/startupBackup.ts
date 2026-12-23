// Deep-clone loaded data.json contents before anything mutates them, so a
// backup always holds the original file (3.5).
export function snapshotLoadedData<T>(data: T | null): T | null {
	return data === null ? null : (JSON.parse(JSON.stringify(data)) as T);
}

// A migration rewrites data.json, so the backup must be written before it.
export function needsPreMigrationBackup(
	data: { schema?: string } | null,
	currentSchema: string,
): boolean {
	return !!data && data.schema !== currentSchema;
}
