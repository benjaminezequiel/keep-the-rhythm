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
 *   A timeKey present on both sides keeps the larger absolute change
 *   (by |w|, then |c|; ties keep the local value). Incoming-wins could
 *   overwrite newer local typing with a stale synced copy; summing
 *   would double-count on every re-sync. Larger-abs wins is idempotent
 *   and loses only the smaller delta.
 * - Rename on the other device: an incoming row with no local key match is
 *   treated as a rename of a local row only when date, both start counts
 *   and at least two changes (same timeKey, w and c) match. One shared
 *   slot proves nothing — two distinct files routinely share it — so a
 *   single-entry rename is left as a new row rather than risk merging
 *   distinct files. The merged row is upserted under the new path and
 *   the old path is returned in `removes` for the caller to delete.
 * - Upserts carry no `id`; the caller resolves the local row by key.
 */
export function mergeDailyActivities(
	local: readonly DailyActivity[],
	incoming: readonly DailyActivity[],
): {
	upserts: DailyActivity[];
	removes: { date: string; filePath: string }[];
	unchanged: number;
} {
	const byKey = new Map<string, DailyActivity>();
	for (const row of local) {
		byKey.set(`${row.date}:${row.filePath}`, row);
	}
	const upserts: DailyActivity[] = [];
	const upsertByKey = new Map<string, DailyActivity>();
	const renamedFrom = new Map<string, string>(); // old key -> new key
	const removes: { date: string; filePath: string }[] = [];
	let unchanged = 0;

	const pushUpsert = (row: DailyActivity) => {
		upsertByKey.set(`${row.date}:${row.filePath}`, row);
		upserts.push(row);
	};
	const removeUpsert = (key: string) => {
		const row = upsertByKey.get(key);
		if (row) {
			upserts.splice(upserts.indexOf(row), 1);
			upsertByKey.delete(key);
		}
	};

	const identicalOverlap = (a: DailyActivity, b: DailyActivity) => {
		const bByKey = new Map((b.changes ?? []).map((c) => [c.timeKey, c]));
		return (a.changes ?? []).filter((c) => {
			const o = bByKey.get(c.timeKey);
			return o !== undefined && o.w === c.w && o.c === c.c;
		}).length;
	};

	const unionChanges = (existing: DailyActivity, inc: DailyActivity) => {
		const mergedByTimeKey = new Map<string, TimeEntry>();
		for (const c of existing.changes ?? []) mergedByTimeKey.set(c.timeKey, { ...c });
		for (const c of inc.changes ?? []) {
			const prior = mergedByTimeKey.get(c.timeKey);
			if (
				prior === undefined ||
				Math.abs(c.w) > Math.abs(prior.w) ||
				(Math.abs(c.w) === Math.abs(prior.w) && Math.abs(c.c) > Math.abs(prior.c))
			) {
				mergedByTimeKey.set(c.timeKey, { ...c });
			}
		}
		return [...mergedByTimeKey.values()].sort((a, b) =>
			a.timeKey.localeCompare(b.timeKey),
		);
	};

	// Best unique rename source for an unmatched incoming row, or undefined
	// when no candidate reaches 2 identical overlaps or the top score ties.
	const bestRenameCandidate = (inc: DailyActivity) => {
		let best: DailyActivity | undefined;
		let bestScore = 0;
		let tied = false;
		for (const row of local) {
			const rowKey = `${row.date}:${row.filePath}`;
			if (
				renamedFrom.has(rowKey) ||
				row.filePath === inc.filePath ||
				row.date !== inc.date ||
				(row.wordCountStart ?? 0) !== (inc.wordCountStart ?? 0) ||
				(row.charCountStart ?? 0) !== (inc.charCountStart ?? 0)
			) {
				continue;
			}
			const score = identicalOverlap(row, inc);
			if (score > bestScore) {
				best = row;
				bestScore = score;
				tied = false;
			} else if (score === bestScore && score >= 2) {
				tied = true;
			}
		}
		return tied || bestScore < 2 ? undefined : best;
	};

	for (const inc of incoming ?? []) {
		if (!inc?.date || !inc?.filePath) continue;
		const key = `${inc.date}:${inc.filePath}`;

		// A row for a path already renamed away folds into the new path.
		const destKey = renamedFrom.get(key);
		if (destKey) {
			const dest = upsertByKey.get(destKey);
			if (dest) dest.changes = unionChanges(dest, inc);
			continue;
		}

		const existing = byKey.get(key);

		if (!existing) {
			const renameOf = bestRenameCandidate(inc);
			if (renameOf) {
				const oldKey = `${renameOf.date}:${renameOf.filePath}`;
				renamedFrom.set(oldKey, key);
				byKey.delete(oldKey);
				// The old path may already have been upserted from an exact
				// match earlier in this sync; fold that work into the new row.
				const base = upsertByKey.get(oldKey) ?? renameOf;
				removeUpsert(oldKey);
				const merged: DailyActivity = {
					date: inc.date,
					filePath: inc.filePath,
					wordCountStart: inc.wordCountStart ?? 0,
					charCountStart: inc.charCountStart ?? 0,
					changes: unionChanges(base, inc),
				};
				pushUpsert(merged);
				byKey.set(key, merged);
				removes.push({ date: renameOf.date, filePath: renameOf.filePath });
				continue;
			}
			const copy: DailyActivity = {
				date: inc.date,
				filePath: inc.filePath,
				wordCountStart: inc.wordCountStart ?? 0,
				charCountStart: inc.charCountStart ?? 0,
				changes: (inc.changes ?? []).map((c) => ({ ...c })),
			};
			pushUpsert(copy);
			byKey.set(key, copy);
			continue;
		}

		const changes = unionChanges(existing, inc);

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
		pushUpsert(merged);
		byKey.set(key, merged);
	}

	return { upserts, removes, unchanged };
}

/** Union only: days already recorded as completed are never removed. */
export function mergeDaysWithCompletedGoal(
	local: readonly string[] | undefined,
	incoming: readonly string[] | undefined,
): string[] {
	return [...new Set([...(local ?? []), ...(incoming ?? [])])].sort();
}
