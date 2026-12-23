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
	const persistedKeys = new Set(local.map((row) => `${row.date}:${row.filePath}`));
	const incomingKeys = new Set(
		(incoming ?? []).map((row) => `${row?.date}:${row?.filePath}`),
	);
	const removes: { date: string; filePath: string }[] = [];
	let unchanged = 0;
	// Exact matches with different start counts may be a recreated file at
	// the same path; hold them until rename detection has run.
	const deferred: DailyActivity[] = [];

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
				(Math.abs(c.w) === Math.abs(prior.w) && Math.abs(c.c) > Math.abs(prior.c)) ||
				// Full magnitude tie: incoming wins, so repeated syncs converge
				// instead of each device keeping its own sign forever.
				(Math.abs(c.w) === Math.abs(prior.w) &&
					Math.abs(c.c) === Math.abs(prior.c))
			) {
				mergedByTimeKey.set(c.timeKey, { ...c });
			}
		}
		return [...mergedByTimeKey.values()].sort((a, b) =>
			a.timeKey.localeCompare(b.timeKey),
		);
	};

	// Local rows overlaid with rows already merged in this sync, by key.
	const candidatePool = () => {
		const pool = new Map<string, DailyActivity>();
		for (const row of local) pool.set(`${row.date}:${row.filePath}`, row);
		for (const [k, row] of upsertByKey) pool.set(k, row);
		return pool;
	};

	const isFullyContained = (inc: DailyActivity, row: DailyActivity) =>
		(inc.changes ?? []).length > 0 &&
		identicalOverlap(row, inc) === (inc.changes ?? []).length;

	const applyExact = (key: string, existing: DailyActivity, inc: DailyActivity) => {
		const changes = unionChanges(existing, inc);
		const same =
			changes.length === (existing.changes ?? []).length &&
			changes.every((c, i) => {
				const e = existing.changes?.[i];
				return e?.timeKey === c.timeKey && e.w === c.w && e.c === c.c;
			});
		if (same) {
			unchanged++;
			return;
		}
		const merged: DailyActivity = { ...existing, id: undefined, changes };
		pushUpsert(merged);
		byKey.set(key, merged);
	};

	// Best unique rename source for an unmatched incoming row, or undefined
	// when no candidate reaches 2 identical overlaps, the top score ties, or
	// the incoming row is already fully contained in the candidate (stale).
	const bestRenameCandidate = (inc: DailyActivity) => {
		let best: DailyActivity | undefined;
		let bestScore = 0;
		let tied = false;
		for (const [rowKey, row] of candidatePool()) {
			if (
				renamedFrom.has(rowKey) ||
				row.filePath === inc.filePath ||
				row.date !== inc.date ||
				(row.wordCountStart ?? 0) !== (inc.wordCountStart ?? 0) ||
				(row.charCountStart ?? 0) !== (inc.charCountStart ?? 0) ||
				isFullyContained(inc, row)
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

		// A row for a path already renamed away folds into the new path,
		// unless it looks like a fresh file at that path (different starts
		// or little shared history): then it is a new row of its own.
		const destKey = renamedFrom.get(key);
		if (destKey) {
			const dest = upsertByKey.get(destKey);
			if (
				dest &&
				(dest.wordCountStart ?? 0) === (inc.wordCountStart ?? 0) &&
				(dest.charCountStart ?? 0) === (inc.charCountStart ?? 0) &&
				identicalOverlap(dest, inc) >= 2
			) {
				dest.changes = unionChanges(dest, inc);
			} else {
				const idx = removes.findIndex(
					(r) => r.date === inc.date && r.filePath === inc.filePath,
				);
				if (idx >= 0) removes.splice(idx, 1);
				const copy: DailyActivity = {
					date: inc.date,
					filePath: inc.filePath,
					wordCountStart: inc.wordCountStart ?? 0,
					charCountStart: inc.charCountStart ?? 0,
					changes: (inc.changes ?? []).map((c) => ({ ...c })),
				};
				pushUpsert(copy);
				byKey.set(key, copy);
			}
			continue;
		}

		const existing = byKey.get(key);

		if (!existing) {
			// Stale duplicate: fully contained in another row that is also
			// in this payload (or was merged in this sync). Skipping it
			// keeps re-syncs from flipping a rename back to the old path.
			let staleDuplicate = false;
			for (const [poolKey, poolRow] of candidatePool()) {
				if (
					poolKey !== key &&
					poolRow.date === inc.date &&
					(poolRow.wordCountStart ?? 0) === (inc.wordCountStart ?? 0) &&
					(poolRow.charCountStart ?? 0) === (inc.charCountStart ?? 0) &&
					(incomingKeys.has(poolKey) || upsertByKey.has(poolKey)) &&
					isFullyContained(inc, poolRow)
				) {
					staleDuplicate = true;
					break;
				}
			}
			if (staleDuplicate) {
				unchanged++;
				continue;
			}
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
				// Only persisted (local) rows need deleting; a candidate that
				// was itself merged in this sync was never written.
				if (persistedKeys.has(oldKey)) {
					removes.push({ date: renameOf.date, filePath: renameOf.filePath });
				}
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

		if (
			(existing.wordCountStart ?? 0) !== (inc.wordCountStart ?? 0) ||
			(existing.charCountStart ?? 0) !== (inc.charCountStart ?? 0)
		) {
			deferred.push(inc);
			continue;
		}
		applyExact(key, existing, inc);
	}

	for (const inc of deferred) {
		const key = `${inc.date}:${inc.filePath}`;
		const destKey = renamedFrom.get(key);
		if (destKey) {
			// Renamed away in this sync: a fresh file at the old path stays
			// its own row (the rename fold guard would reject it anyway).
			const idx = removes.findIndex(
				(r) => r.date === inc.date && r.filePath === inc.filePath,
			);
			if (idx >= 0) removes.splice(idx, 1);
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
		const existing = byKey.get(key);
		if (existing) applyExact(key, existing, inc);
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
