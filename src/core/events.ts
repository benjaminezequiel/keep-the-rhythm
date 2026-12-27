import type KeepTheRhythm from "../main";
import { TargetCount, Unit } from "@/defs/types";
import {
	getActivtityForFile,
	getCurrentCount,
	noteVaultCountEdit,
} from "@/db/queries";
import { EVENTS, state } from "./pluginState";
import { getDB } from "../db/db";
import { DailyActivity, TimeEntry } from "@/db/types";
import { TFile, Editor, MarkdownView, MarkdownFileInfo } from "obsidian";
import { getLanguageBasedWordCount } from "@/core/wordCounting";
import { getCurrentTimeKey } from "@/utils/dateUtils";
import {
	takeDelta,
	resolveActivity,
	checkDayChange,
	forgetFile,
	getTrackedCounts,
} from "./activityTracker";
import { getFileWordAndCharCount, sumTimeEntries } from "@/utils/utils";
import { renameTrackedPath } from "./activityTracker";
import { isPathExcluded, parseExcludedPatterns } from "./pathExclusion";

/** Markdown is edited in the editor; canvas files only change through
 * vault events, so they are tracked there but never in the editor. */
function isTrackedFile(file: TFile): boolean {
	return file.extension === "md" || file.extension === "canvas";
}

function isExcludedFile(file: TFile): boolean {
	const patterns = parseExcludedPatterns(
		state.plugin?.data?.settings?.excludedPaths,
	);
	return isPathExcluded(file.path, patterns);
}

/** Whether an editor holds a whole note. Plugins such as Kanban and
 * Lineage edit one card at a time in an editor that names the whole board
 * as its file, so its text cannot be counted as the file's content. Only
 * the view a tab actually shows is trusted; other edits are counted by
 * handleVaultModify once the file is saved. */
export function isWholeNoteEditor(
	info: MarkdownView | MarkdownFileInfo,
): boolean {
	return info instanceof MarkdownView && info.leaf?.view === info;
}

let dbUpdateTimeout: number | null = null;
// One pending activity per file: a single slot dropped the previous file's
// flush when the user switched files within the debounce window (Phase 4).
const pendingActivities = new Map<string, DailyActivity>();
const DEBOUNCE_TIME = 100; // ms

/**
 * @function handleEditorChange
 * Fires everytime the user makes an input inside a Markdown editor;
 * Is not fired when focused file changes (file-open)
 */
export async function handleEditorChange(
	editor: Editor,
	info: MarkdownView | MarkdownFileInfo,
	plugin: KeepTheRhythm,
) {
	const file = info.file;
	if (!file || file.extension !== "md" || isExcludedFile(file)) return;

	checkDayChange();

	const content = editor.getValue();
	await applyCounts(file, {
		words: getLanguageBasedWordCount(
			content,
			plugin.data.settings.enabledLanguages,
			plugin.data.settings,
		),
		chars: content.length,
	});
}

/** Records a count change for a file: resolves the day's activity,
 * takes the delta since the last known counts, and schedules a flush. */
async function applyCounts(
	file: TFile,
	counts: { words: number; chars: number },
	seed?: { words: number; chars: number },
) {
	const activity = await resolveActivity(file, seed ?? counts);
	state.setCurrentActivity(activity);

	const { wordsAdded, charsAdded } = takeDelta(
		file,
		counts.words,
		counts.chars,
	);

	if (state.plugin.data.stats && (wordsAdded !== 0 || charsAdded !== 0)) {
		if (state.plugin.data.stats.wholeVaultWordCount !== undefined) {
			state.plugin.data.stats.wholeVaultWordCount += wordsAdded;
		}
		if (state.plugin.data.stats.wholeVaultCharCount !== undefined) {
			state.plugin.data.stats.wholeVaultCharCount += charsAdded;
		}
		// While a scan is running the totals are still undefined, so the
		// increments above are skipped; record the delta against the scan
		// instead, or it is lost when the scan's stale reads are assigned.
		noteVaultCountEdit(file.path, wordsAdded, charsAdded);
	}

	/**
	 * @const lastTimeKey Get's last key saved for this DailyActivity
	 * @const currentTimeKey Rounds current time to multiples of 5 so data is saved in consistent blocks
	 * Uses floors so it always rounds down (since you can write words in the future rsrs)
	 */
	if (!activity.changes) activity.changes = [];
	const currentTimeKey = getCurrentTimeKey();
	const existing = activity.changes.find((e) => e.timeKey === currentTimeKey);

	if (existing) {
		existing.w += wordsAdded;
		existing.c += charsAdded;
	} else {
		activity.changes.push({
			timeKey: currentTimeKey,
			w: wordsAdded,
			c: charsAdded,
		});
	}

	// Typing only changes today: refresh today-dependent views only (2.1).
	state.emit(EVENTS.REFRESH_TODAY);
	scheduleFlush(activity);
}

/** Counts a file changed outside the editor (e.g. an external editor or
 * a sync). The delta is measured against the last known counts; on the
 * first sight of a file in this session the baseline is its current
 * content, so only subsequent changes are counted. */
export async function handleVaultModify(file: TFile) {
	if (!file || !isTrackedFile(file) || isExcludedFile(file)) return;
	checkDayChange();
	const content = await state.plugin.app.vault.read(file);
	const [words, chars] = await getFileWordAndCharCount(
		content,
		state.plugin.data.settings.enabledLanguages,
		file.extension,
	);
	await applyCounts(file, { words, chars });
}

/** Counts a newly created file against a zero baseline, so its initial
 * content is recorded instead of being absorbed as the baseline.
 * Obsidian also emits `create` for pre-existing files when a vault is
 * first indexed in a session; those already have a row for today, and
 * must be treated like a modify instead, or their content would be
 * counted a second time. */
export async function handleVaultCreate(file: TFile) {
	if (!file || !isTrackedFile(file) || isExcludedFile(file)) return;
	checkDayChange();
	const content = await state.plugin.app.vault.read(file);
	const [words, chars] = await getFileWordAndCharCount(
		content,
		state.plugin.data.settings.enabledLanguages,
		file.extension,
	);
	const alreadyTracked = await getDB()
		.dailyActivity.where("[date+filePath]")
		.equals([state.today, file.path])
		.first();
	await applyCounts(
		file,
		{ words, chars },
		alreadyTracked ? undefined : { words: 0, chars: 0 },
	);
}

/**
 * @function handleFileOpen
 * - Updates the state to match the current opened file
 * - Creates an activity for the opened file if it doens't exist
 * - Checks if the day passed to update data (maybe should be somewhere else)
 */

export async function handleFileOpen(file: TFile) {
	if (!file || !isTrackedFile(file) || isExcludedFile(file)) {
		return;
	}
	checkDayChange();

	const activity = await resolveActivity(file);
	state.setCurrentActivity(activity);
	state.emit(EVENTS.REFRESH_TODAY);
}

/**
 * @function flushChangesToDB
 * Debounced function that matches the state to the DB entries;
 */
async function flushChangesToDB(activity: DailyActivity) {
	// TODO: use this globally, making all updates on info real time by using stores but flushing them to the DB ocasionally.
	// probably here is a good moment to update the STREAK data?

	if (!activity?.filePath) return;

	await getDB()
		.dailyActivity.where("[date+filePath]")
		.equals([activity.date, activity.filePath])
		.modify((dailyEntry) => {
			const existingChanges: TimeEntry[] = dailyEntry.changes || [];
			const currentChanges: TimeEntry[] = activity.changes;

			// Convert existing changes to a map
			const mergedMap: Record<string, TimeEntry> = {};
			for (const entry of existingChanges) {
				mergedMap[entry.timeKey] = { ...entry };
			}

			for (const entry of currentChanges) {
				if (mergedMap[entry.timeKey]) {
					mergedMap[entry.timeKey].w = entry.w;
					mergedMap[entry.timeKey].c = entry.c;
				} else {
					mergedMap[entry.timeKey] = { ...entry };
				}
			}

			// Convert map back to array and sort by timeKey
			dailyEntry.changes = Object.values(mergedMap).sort((a, b) =>
				a.timeKey.localeCompare(b.timeKey),
			);
		});

	// Typing writes the DB here, not on REFRESH_TODAY (emitted before the
	// write), and saveDataToJSON reads dailyActivity from the DB — so
	// schedule the save only now, after the flush. Without this, typing
	// alone never reached data.json until unload or a streak change (3.1).
	state.plugin.quietSave();
	// Awaited so unload (flushNow -> flush) persists any streak change
	// from this flush before the writer is flushed and the DB closed.
	await checkStreak();
	state.emit(EVENTS.REFRESH_TODAY);
}

function scheduleFlush(activity: DailyActivity) {
	pendingActivities.set(`${activity.date}:${activity.filePath}`, activity);
	if (dbUpdateTimeout) window.clearTimeout(dbUpdateTimeout);
	dbUpdateTimeout = window.setTimeout(() => void flushNow(), DEBOUNCE_TIME);
}

export async function flushNow() {
	if (dbUpdateTimeout) {
		window.clearTimeout(dbUpdateTimeout);
		dbUpdateTimeout = null;
	}
	const activities = [...pendingActivities.values()];
	pendingActivities.clear();
	for (const activity of activities) {
		await flushChangesToDB(activity);
	}
}

/**
 * @function checkStreak
 */

async function checkStreak() {
	const writtenToday = await getCurrentCount(
		Unit.WORD,
		TargetCount.CURRENT_DAY,
	);

	const goal = state.plugin.data?.settings?.dailyWritingGoal || 500;

	if (writtenToday >= goal) {
		await state.plugin.updateCurrentStreak(true);
	} else {
		await state.plugin.updateCurrentStreak(false);
	}
}

/**
s * Should probably just get the fileWordCount and consider it as delta in it's dailyActivity?
 */
export async function handleFileDelete(file: TFile) {
	if (!file || file.extension !== "md") {
		return;
	}

	try {
		await flushNow();

		const counts = getTrackedCounts(file.path); // before forgetting
		const existing = await getActivtityForFile(state.today, file.path);
		const timeKey = getCurrentTimeKey();

		const words =
			counts?.words ??
			(existing ? sumTimeEntries(existing, Unit.WORD, false) : 0);
		const chars =
			counts?.chars ??
			(existing ? sumTimeEntries(existing, Unit.CHAR, false) : 0);

		if (!state.plugin.data.settings.ignoreDeletedFiles) {
			const change = { timeKey, w: -words, c: -chars };

			if (existing) {
				await getDB()
					.dailyActivity.where("[date+filePath]")
					.equals([state.today, file.path])
					.modify((row) => {
						// Merge into the same timeKey entry instead of
						// appending a duplicate: flushChangesToDB merges
						// by timeKey, so a duplicate would collapse and
						// lose the earlier delta.
						const entry = (row.changes ?? []).find(
							(e) => e.timeKey === change.timeKey,
						);
						if (entry) {
							entry.w += change.w;
							entry.c += change.c;
						} else {
							row.changes = [...(row.changes ?? []), change];
						}
					});
			} else if (words !== 0 || chars !== 0) {
				await getDB().dailyActivity.add({
					date: state.today,
					filePath: file.path,
					wordCountStart: 0,
					charCountStart: 0,
					changes: [change],
				});
			}
		}

		forgetFile(file.path);
		if (state.currentActivity?.filePath === file.path)
			state.setCurrentActivity(null);
		state.emit(EVENTS.REFRESH_EVERYTHING);
	} catch (error) {
		console.error(`KTR failed deleting ${file.path} | ${error}`);
	}
}

/**
 * @function handleFileRename
 * Update all references to this file to match new filepath
 */
export async function handleFileRename(file: TFile, oldPath: string) {
	try {
		await flushNow();
		await getDB()
			.dailyActivity.where("filePath")
			.equals(oldPath)
			.modify((dailyEntry) => {
				dailyEntry.filePath = file.path;
			});

		renameTrackedPath(oldPath, file.path);

		state.emit(EVENTS.REFRESH_EVERYTHING);
	} catch (error) {
		console.error(`KTR failed renaming ${file.path} | ${error}`);
	}
}
