import type { DailyActivity, TimeEntry } from "@/db/types";

/**
 * Merge incoming `dailyActivity` rows (from another device's data.json)
 * into the local set. Identity is date + filePath — never the Dexie `id`,
 * which is auto-incremented independently on each device.
 *
 * Rules (see NOTES.md):
 * - Union by date+filePath; incoming rows never delete local rows
 *   (there are no tombstones, so "missing from incoming" cannot be
 *   distinguished from "not yet synced").
 * - Same file on both devices: time entries are unioned by timeKey.
 *   A timeKey present on both sides takes the incoming value (last-sync-wins).
 *   Summing would double-count on every re-sync; incoming-wins is idempotent.
 * - Upserts carry no `id`; the caller resolves the local row by key.
 */
export function mergeDailyActivities(
	local: readonly DailyActivity[],
	incoming: readonly DailyActivity[],
): { upserts: DailyActivity[]; unchanged: number } {
	const byKey = new Map<string, DailyActivity>();
	for (const row of local) {
		byKey.set(`${row.date}:${row.filePath}`, row);
	}

	const upserts: DailyActivity[] = [];
	let unchanged = 0;

	for (const inc of incoming ?? []) {
		if (!inc?.date || !inc?.filePath) continue;
		const key = `${inc.date}:${inc.filePath}`;
		const existing = byKey.get(key);

		if (!existing) {
			const copy: DailyActivity = {
				date: inc.date,
				filePath: inc.filePath,
				wordCountStart: inc.wordCountStart ?? 0,
				charCountStart: inc.charCountStart ?? 0,
				changes: (inc.changes ?? []).map((c) => ({ ...c })),
			};
			upserts.push(copy);
			byKey.set(key, copy);
			continue;
		}

		const mergedByTimeKey = new Map<string, TimeEntry>();
		for (const c of existing.changes ?? []) mergedByTimeKey.set(c.timeKey, { ...c });
		for (const c of inc.changes ?? []) mergedByTimeKey.set(c.timeKey, { ...c });
		const changes = [...mergedByTimeKey.values()].sort((a, b) =>
			a.timeKey.localeCompare(b.timeKey),
		);

		const same =
			changes.length === (existing.changes ?? []).length &&
			changes.every((c, i) => {
				const e = existing.changes?.[i];
				return e?.timeKey === c.timeKey && e.w === c.w && e.c === c.c;
			});

		if (same) {
			unchanged++;
			continue;
		}

		const merged: DailyActivity = {
			...existing,
			id: undefined,
			changes,
		};
		upserts.push(merged);
		byKey.set(key, merged);
	}

	return { upserts, unchanged };
}

/** Union only: days already recorded as completed are never removed. */
export function mergeDaysWithCompletedGoal(
	local: readonly string[] | undefined,
	incoming: readonly string[] | undefined,
): string[] {
	return [...new Set([...(local ?? []), ...(incoming ?? [])])].sort();
}
