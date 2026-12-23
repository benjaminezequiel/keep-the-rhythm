import { TimeEntry } from "./types";
import { getCurrentTimeKey } from "@/utils/dateUtils";
import { getDateStreaks } from "@/utils/utils";
import { getDB } from "./db";
import { Language, Unit, TargetCount, CalculationType } from "../defs/types";
import { formatDate } from "@/utils/dateUtils";
import { EVENTS, state } from "@/core/pluginState";
import {
	getStartOfMonth,
	getStartOfWeek,
	getStartOfYear,
} from "@/utils/dateUtils";
import { sumTimeEntries } from "@/utils/utils";
import { DailyActivity } from "./types";
import { moment as _moment, Notice, Vault } from "obsidian";
import { getFileWordAndCharCount } from "@/utils/utils";
import {
	getTrackedCounts,
	forgetFile,
	applyManualDelta,
} from "@/core/activityTracker";
import { getLanguageBasedWordCount } from "@/core/wordCounting";
import { isPathExcluded, parseExcludedPatterns } from "@/core/pathExclusion";

const moment = _moment as unknown as typeof _moment.default;

export async function getActivityByDate(date: string) {
	return await getDB().dailyActivity.where("date").equals(date).toArray();
}

/** Expects that there is only one activity for that file */
// TODO: maybe I could check here if the file activity is duplicated to avoid errors.
export async function getActivtityForFile(date: string, filePath: string) {
	return await getDB()
		.dailyActivity.where("[date+filePath]")
		.equals([date, filePath])
		.first();
}

export async function getTotalValueByDate(
	date: string,
	unit: Unit,
): Promise<number> {
	const activities = await getDB()
		.dailyActivity.where("date")
		.equals(date)
		.toArray();

	const value = activities.reduce((sum, activity) => {
		return sum + sumTimeEntries(activity, unit, true);
	}, 0);

	return value || 0;
}

// Past-date range totals are immutable while typing: cache them and only
// invalidate on REFRESH_EVERYTHING (sync, deletes, renames, manual entries
// for past dates all emit it). Ranges including today are never cached (2.1).
const pastRangeCache = new Map<string, number>();
// Bumped on every invalidation: a scan that started before an
// invalidation must not write its pre-write total back into the cache.
let pastRangeCacheGeneration = 0;

export function clearPastRangeCache() {
	pastRangeCache.clear();
	pastRangeCacheGeneration++;
}
state.on(EVENTS.REFRESH_EVERYTHING, clearPastRangeCache);

async function sumRange(startDate: string, endDate: string, unit: Unit) {
	const activities = await getDB()
		.dailyActivity.where("date")
		.between(startDate, endDate, true, true)
		.toArray();
	return activities.reduce(
		(sum, activity) => sum + sumTimeEntries(activity, unit, true),
		0,
	);
}

// Scans, caches, and re-scans if an invalidation landed mid-scan, so the
// caller that started before the invalidation still returns fresh data.
// Retries are bounded: under a burst of invalidations the caller returns
// the latest scan (possibly slightly stale, never cached) instead of
// starving forever.
const MAX_CACHE_RETRIES = 3;

async function sumRangeCached(
	startDate: string,
	endDate: string,
	unit: Unit,
	cacheKey: string,
): Promise<number> {
	for (let attempt = 0; ; attempt++) {
		const generation = pastRangeCacheGeneration;
		const value = await sumRange(startDate, endDate, unit);
		if (
			generation === pastRangeCacheGeneration ||
			attempt >= MAX_CACHE_RETRIES
		) {
			if (generation === pastRangeCacheGeneration) {
				pastRangeCache.set(cacheKey, value);
			}
			return value;
		}
	}
}

export async function getTotalValueInDateRange(
	startDate: string,
	endDate: string,
	unit: Unit,
) {
	// Ranges ending today change with every keystroke, but their past part
	// is stable: cache [startDate, yesterday] and fetch today fresh (2.1).
	if (endDate === state.today && startDate < state.today) {
		const pastEnd = moment(state.today)
			.subtract(1, "day")
			.format("YYYY-MM-DD");
		const cacheKey = `${startDate}|${pastEnd}|${unit}`;
		// The generation check spans both fetches: an edit landing during
		// the today fetch must not pair a stale past part with fresh today.
		for (let attempt = 0; ; attempt++) {
			const generation = pastRangeCacheGeneration;
			const past =
				pastRangeCache.get(cacheKey) ??
				(await sumRangeCached(startDate, pastEnd, unit, cacheKey));
			const total =
				past + (await getTotalValueByDate(state.today, unit));
			if (
				generation === pastRangeCacheGeneration ||
				attempt >= MAX_CACHE_RETRIES
			) {
				return total;
			}
		}
	}
	if (endDate < state.today) {
		const cacheKey = `${startDate}|${endDate}|${unit}`;
		const cached = pastRangeCache.get(cacheKey);
		if (cached !== undefined) return cached;
		return sumRangeCached(startDate, endDate, unit, cacheKey);
	}
	return sumRange(startDate, endDate, unit);
}

export async function removeDuplicatedDailyEntries() {
	const allEntries = await getDB().dailyActivity.toArray();

	// Create a map to track unique entries by date+filePath
	const uniqueEntries = new Map<string, DailyActivity>();
	const duplicateIds: number[] = [];

	for (const entry of allEntries) {
		const key = `${entry.date}-${entry.filePath}`;

		if (!uniqueEntries.has(key)) {
			uniqueEntries.set(key, entry);
		} else {
			const existingEntry = uniqueEntries.get(key);
			if (!existingEntry) continue;

			for (const change of entry.changes ?? []) {
				const existingChange = existingEntry.changes?.find(
					(item) => item.timeKey === change.timeKey,
				);
				if (existingChange) {
					existingChange.w += change.w;
					existingChange.c += change.c;
				} else {
					existingEntry.changes = [
						...(existingEntry.changes ?? []),
						{ ...change },
					];
				}
			}

			if (entry.id !== undefined) {
				duplicateIds.push(entry.id);
			}
		}
	}

	// Update all the merged entries
	for (const entry of uniqueEntries.values()) {
		if (entry.id !== undefined) {
			await getDB().dailyActivity.update(entry.id, {
				changes: entry.changes,
			});
		}
	}

	// Delete all duplicates
	if (duplicateIds.length > 0) {
		await getDB().dailyActivity.bulkDelete(duplicateIds);
	}

	return {
		totalEntries: allEntries.length,
		uniqueEntries: uniqueEntries.size,
		duplicatesRemoved: duplicateIds.length,
	};
}

export async function getActivitiesFromLast24Hours(): Promise<DailyActivity[]> {
	const now = moment();
	const yesterday = now.clone().subtract(1, "day").format("YYYY-MM-DD");
	const today = now.format("YYYY-MM-DD");

	const yesterdayActivities = await getDB()
		.dailyActivity.where("date")
		.equals(yesterday)
		.toArray();

	const todayActivities = await getDB()
		.dailyActivity.where("date")
		.equals(today)
		.toArray();

	return [...yesterdayActivities, ...todayActivities];
}

export async function getTotalValueFromLast24Hours(
	unit: Unit,
): Promise<number> {
	const activities = await getActivitiesFromLast24Hours();
	return sumLast24Hours(activities, unit);
}

export function sumLast24Hours(
	activities: DailyActivity[],
	unit: Unit,
	now: Date = new Date(),
): number {
	const cutoff = moment(now).subtract(24, "hours");

	let total = 0;

	for (const activity of activities) {
		if (!activity.changes) continue;

		for (const entry of activity.changes) {
			const fullDateTime = moment(`${activity.date}T${entry.timeKey}`);

			if (fullDateTime.isValid() && fullDateTime.isAfter(cutoff)) {
				total += unit === Unit.WORD ? entry.w : entry.c;
			}
		}
	}

	return total;
}

let vaultCountInFlight: Promise<void> | null = null;
// Paths already read by the running scan, and deltas typed into them
// during the scan (their cached content was already captured, so the
// final totals must include the deltas rather than the stale reads).
let scanReadPaths: Set<string> | null = null;
let scanPendingDelta = { words: 0, chars: 0 };

/** Records a typing delta against a running whole-vault scan, if any. */
export function noteVaultCountEdit(
	filePath: string,
	wordsAdded: number,
	charsAdded: number,
) {
	if (!scanReadPaths?.has(filePath)) return;
	scanPendingDelta.words += wordsAdded;
	scanPendingDelta.chars += charsAdded;
}

async function recalculateWholeVaultCount(
	vault: Vault,
	enabledLanguages: Language[],
): Promise<void> {
	if (!state.plugin.data.stats) return;
	// expensive! Concurrent callers share this one promise (1.6).
	const files = [
		...vault.getMarkdownFiles(),
		...vault.getFiles().filter((file) => file.extension === "canvas"),
	];
	const excludedPatterns = parseExcludedPatterns(
		state.plugin.data.settings?.excludedPaths,
	);
	let wordSum = 0;
	let charSum = 0;
	scanReadPaths = new Set();
	scanPendingDelta = { words: 0, chars: 0 };
	try {
		for (let i = 0; i < files.length; i++) {
			if (isPathExcluded(files[i].path, excludedPatterns)) continue;
			const fileContent = await vault.cachedRead(files[i]);
			const [fileWordCount, fileCharCount] =
				await getFileWordAndCharCount(
					fileContent,
					enabledLanguages,
					files[i].extension,
				);
			wordSum += fileWordCount;
			charSum += fileCharCount;
			scanReadPaths.add(files[i].path);
			// Yield to the UI periodically during the scan.
			if (i % 25 === 24) {
				await new Promise((resolve) => window.setTimeout(resolve, 0));
			}
		}
	} finally {
		scanReadPaths = null;
	}
	wordSum += scanPendingDelta.words;
	charSum += scanPendingDelta.chars;
	state.plugin.data.stats.wholeVaultWordCount = wordSum;
	state.plugin.data.stats.wholeVaultCharCount = charSum;
}

export async function getWholeVaultCount(
	unit: Unit,
	vault: Vault,
	enabledLanguages: Language[],
) {
	const needsRecalc =
		state.plugin.data.stats?.wholeVaultWordCount === undefined ||
		state.plugin.data.stats?.wholeVaultCharCount === undefined;

	if (needsRecalc) {
		if (!state.plugin.data.stats) {
			return 0;
		}
		if (!vaultCountInFlight) {
			vaultCountInFlight = recalculateWholeVaultCount(
				vault,
				enabledLanguages,
			).finally(() => {
				vaultCountInFlight = null;
			});
		}
		await vaultCountInFlight;
	}

	// get base count + activity changes
	const baseCount =
		unit === Unit.CHAR
			? state.plugin.data.stats?.wholeVaultCharCount
			: state.plugin.data.stats?.wholeVaultWordCount;
	if (!baseCount) return 0;

	return baseCount;
}

export async function getCurrentCount(
	unit: Unit,
	target: TargetCount,
	calc?: CalculationType,
): Promise<number> {
	if (target === TargetCount.CURRENT_FILE) {
		const activeFile = state.plugin.app.workspace.getActiveFile();
		if (!activeFile || activeFile.extension !== "md") return 0;

		// handleEditorChange already computed this from the live editor
		const tracked = getTrackedCounts(activeFile.path);
		if (tracked) return unit === Unit.CHAR ? tracked.chars : tracked.words;

		// File open but never edited this session
		const content = await state.plugin.app.vault.cachedRead(activeFile);
		return unit === Unit.CHAR
			? content.length
			: getLanguageBasedWordCount(
					content,
					state.plugin.data.settings.enabledLanguages,
					state.plugin.data.settings,
				);
	}

	let startDate: string;
	let totalDays: number;

	switch (target) {
		case TargetCount.CURRENT_STREAK:
			// return state.plugin.data?.stats?.currentStreak || 0;
			if (state.plugin.data.stats?.daysWithCompletedGoal) {
				const { currentStreak } = getDateStreaks(
					state.plugin.data.stats?.daysWithCompletedGoal,
				);
				return currentStreak;
			} else {
				return 0;
			}

		case TargetCount.CURRENT_DAY:
			return await getTotalValueByDate(state.today, unit);

		case TargetCount.CURRENT_WEEK:
			startDate = formatDate(
				getStartOfWeek(
					new Date(),
					state.plugin.data.settings?.startOfTheWeek === "SUNDAY" ? 7 : 1,
				),
			);
			totalDays = moment(state.today).diff(startDate, "days") + 1;
			break;

		case TargetCount.CURRENT_MONTH:
			startDate = formatDate(getStartOfMonth(new Date()));
			totalDays = moment(state.today).diff(startDate, "days") + 1;
			break;

		case TargetCount.CURRENT_YEAR:
			startDate = formatDate(getStartOfYear(new Date()));
			totalDays =
				Math.floor(
					(new Date(state.today).getTime() -
						new Date(startDate).getTime()) /
						(1000 * 3600 * 24),
				) + 1;
			break;

		case TargetCount.LAST_DAY:
			return getTotalValueFromLast24Hours(unit);
			break;

		case TargetCount.LAST_WEEK:
			startDate = moment(state.today)
				.subtract(7, "days")
				.format("YYYY-MM-DD");
			totalDays = 7;
			break;

		case TargetCount.LAST_MONTH:
			startDate = moment(state.today)
				.subtract(30, "days")
				.format("YYYY-MM-DD");
			totalDays = 30;
			break;

		case TargetCount.LAST_YEAR:
			startDate = moment(state.today)
				.subtract(365, "days")
				.format("YYYY-MM-DD");
			totalDays = 365;
			break;

		case TargetCount.WHOLE_VAULT:
			return await getWholeVaultCount(
				unit,
				state.plugin.app.vault,
				state.plugin.data.settings.enabledLanguages,
			);

		default:
			throw new Error("Unsupported target type");
	}

	const value = await getTotalValueInDateRange(startDate, state.today, unit);
	return calc === CalculationType.AVG ? Math.round(value / totalDays) : value;
}

export const deleteActivityById = async (entryId: number | undefined) => {
	if (!entryId) return;

	const entry = await getDB().dailyActivity.get(entryId);
	await getDB().dailyActivity.delete(entryId);

	if (entry) forgetFile(entry.filePath, entry.date);
};

export const deleteActivityFromDate = async (
	filePath: string,
	date: string,
) => {
	if (filePath == state.currentActivity?.filePath) {
		state.setCurrentActivity(null);
	}

	const entry = await getDB()
		.dailyActivity.where("[date+filePath]")
		.equals([date, filePath])
		.first();

	if (entry?.id) {
		await getDB().dailyActivity.delete(entry.id);
		forgetFile(filePath, date);
		state.emit(EVENTS.REFRESH_EVERYTHING);
	} else {
		new Notice(
			"Failed to delete this entry! This is a bug, contact the developer.",
		);
	}
};

export async function addDeltaToActivity(
	dailyActivity: DailyActivity,
	wordsDelta: number,
	charsDelta: number,
) {
	const currentTimeKey = getCurrentTimeKey();

	await getDB()
		.dailyActivity.where("[date+filePath]")
		.equals([dailyActivity.date, dailyActivity.filePath])
		.modify((selectedEntry) => {
			const lastTimeEntry =
				selectedEntry.changes[selectedEntry.changes.length - 1];
			const lastTimeKey = lastTimeEntry?.timeKey; // If there is no last key, a new one is gonna be created anyway

			// If timekey is updated (snaps to last 5min)
			// Then we just add the delta to it
			// Otherwise create new entry

			if (lastTimeKey == currentTimeKey) {
				const existingIndex = selectedEntry.changes.findIndex(
					(e) => e.timeKey === lastTimeKey,
				);

				// add the recieved delta to the existing delta
				selectedEntry.changes[existingIndex] = {
					timeKey: lastTimeKey,
					w: wordsDelta + lastTimeEntry.w,
					c: charsDelta + lastTimeEntry.c,
				};
			}
			if (lastTimeKey !== currentTimeKey) {
				const newEntry: TimeEntry = {
					timeKey: currentTimeKey,
					w: wordsDelta,
					c: charsDelta,
				};

				selectedEntry.changes.push(newEntry);
			}
		});
	// Keep the in-memory cache in sync, or the next keystroke's flush
	// overwrites this delta from the stale cached activity (1.2).
	applyManualDelta(
		dailyActivity.date,
		dailyActivity.filePath,
		currentTimeKey,
		wordsDelta,
		charsDelta,
	);
}
