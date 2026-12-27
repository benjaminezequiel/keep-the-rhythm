import { ManualEntryModal } from "./ui/components/ManualEntry";
import {
	Plugin,
	TFile,
	TAbstractFile,
	Notice,
	moment as _moment,
} from "obsidian";

import {
	ColorConfig,
	deepMergeSettings,
	cloneDefaultSettings,
	STARTING_STATS,
	PluginData,
} from "@/defs/types";

import { invalidateAll } from "@/core/activityTracker";
import { closeDB, getDB, initDatabase } from "@/db/db";
import { EVENTS, state } from "@/core/pluginState";
import { PluginView, VIEW_TYPE } from "@/ui/views/PluginView";
import { migrateDataFromOldFormat, OldFormat } from "@/utils/migrateData";
import { SettingsTab } from "@/ui/settings/SettingsTab";
import { formatDate } from "@/utils/dateUtils";
import { checkDayChange } from "@/core/activityTracker";

import * as events from "@/core/events";
import * as codeBlocks from "@/core/codeBlocks";
import {
	checkPreviousStreak,
	activateSidebarView,
	insertCustomCodeBlock,
} from "@/core/commands";
import { CUSTOM_CODE_BLOCK_COMMANDS } from "@/core/codeBlockTemplates";
import {
	mergeDailyActivities,
	mergeDaysWithCompletedGoal,
} from "@/core/syncMerge";
import { JsonWriter } from "@/core/jsonWriter";
import { isRestorableBackup, sortBackupPaths } from "@/core/backupRestore";
import { RestoreBackupModal } from "@/ui/modals/RestoreBackupModal";
import { DeleteTodayModal } from "@/ui/modals/DeleteTodayModal";
import { getWholeVaultCount } from "@/db/queries";
import { Unit } from "@/defs/types";
import { YearRecapModal } from "@/ui/modals/YearRecapModal";
import {
	computeYearRecap,
	previousYearWords,
	type RecapView,
} from "@/core/yearRecap";
import { needsPreMigrationBackup, snapshotLoadedData } from "@/core/startupBackup";
import { updateStreakDays } from "@/core/streak";
import { planBackupPrune } from "@/core/backups";

const moment = _moment as unknown as typeof _moment.default;

// Obsidian calls onload/onunload without awaiting them, so a fast
// disable/enable can interleave a new onload with a still-running
// unload (or a second unload with the first). The DB-touching part of
// onload and cleanupOnUnload run through this chain so they execute
// strictly in call order and never overlap.
let lifecycleChain: Promise<void> = Promise.resolve();

function enqueueLifecycle<T>(task: () => Promise<T>): Promise<T> {
	const run = lifecycleChain.then(task, task);
	lifecycleChain = run.then(
		() => undefined,
		() => undefined,
	);
	return run;
}

export default class KeepTheRhythm extends Plugin {
	data: PluginData = {
		schema: "0.2",
		settings: cloneDefaultSettings(),
		stats: {
			dailyActivity: [],
		},
	};

	private LAST_BREAKING_CHANGE_TO_SCHEMA = "0.2";

	private jsonWriter = new JsonWriter(() => this.saveDataToJSON(), 1000, 10000);

	/** Loads data.json into the DB. Runs through enqueueLifecycle so it
	 * never overlaps a cleanupOnUnload. Returns the pre-mutation snapshot
	 * for the deferred backup. */
	private async loadInitialData(): Promise<PluginData | null> {
		state.setPlugin(this);
		await initDatabase();

		const loadedData =
			(await this.loadData()) as unknown as PluginData | null;
		// Freeze the original contents before any mutation, migration or save.
		const originalData = snapshotLoadedData(loadedData);

		// A migration rewrites data.json, so its backup must land first.
		if (
			needsPreMigrationBackup(originalData, this.LAST_BREAKING_CHANGE_TO_SCHEMA)
		) {
			try {
				await this.backupDataToVaultFolder(originalData!);
			} catch (err) {
				console.error("KTR Error trying to create backup: ", err);
			}
		}

		/** Data is only loaded into dexie if it's the correct schema */
		if (
			loadedData &&
			loadedData.schema == this.LAST_BREAKING_CHANGE_TO_SCHEMA
		) {
			await this.initializeDataFromJSON(loadedData);
		} else if (
			loadedData &&
			loadedData.schema !== this.LAST_BREAKING_CHANGE_TO_SCHEMA
		) {
			new Notice("KTR: Migrating data from previous versions...");
			await this.migrateDataFromJSON(loadedData);
		} else if (!loadedData) {
			this.data.schema = this.LAST_BREAKING_CHANGE_TO_SCHEMA;
			this.data.stats = {
				...STARTING_STATS,
			};
		} else {
			this.data.stats = loadedData.stats;
			this.data.settings = loadedData.settings;
		}

		await this.saveData(this.data);
		return originalData;
	}

	async onload() {
		// Serialized against any in-flight cleanupOnUnload: initDatabase's
		// clear must never run while a previous unload is flushing.
		const originalData = await enqueueLifecycle(() =>
			this.loadInitialData(),
		);

		this.registerInterval(
			window.setInterval(() => {
				checkDayChange();
			}, 30_000),
		);
		this.registerDomEvent(document, "visibilitychange", () =>
			checkDayChange(),
		);

		// Backups and staleness checks are file I/O not needed before the
		// workspace is ready; deferring them keeps onload (and the first
		// keystroke) off the critical path. Data loading itself stays in
		// onload because early edits depend on it (2.4). Registered only
		// after initialization: onLayoutReady fires immediately when the
		// layout is already ready, and checkVaultCountStaleness must read
		// a populated DB and the loaded stats.
		this.app.workspace.onLayoutReady(() => {
			void (async () => {
				if (originalData) {
					try {
						await this.backupDataToVaultFolder(originalData);
					} catch (err) {
						console.error("KTR Error trying to create backup: ", err);
					}
				}
				await this.checkVaultCountStaleness();
			})();
		});

		// #endregion

		state.setToday();

		// /** Set of utility functions that registers required objects and sets plugin state */

		/** Initialize SIDEBAR view */
		this.registerView(VIEW_TYPE, (leaf) => {
			return new PluginView(leaf, this);
		});

		this.initializeCommands();
		this.initializeEvents();
		this.applyColorStyles();
		this.addSettingTab(new SettingsTab(this.app, this));

		/** Registers CUSTOM CODE BLOCKS */
		this.registerMarkdownCodeBlockProcessor(
			"ktr-heatmap",
			codeBlocks.createHeatmapCodeBlock,
		);

		this.registerMarkdownCodeBlockProcessor(
			"ktr-slots",
			codeBlocks.createSlotsCodeBlock,
		);

		this.registerMarkdownCodeBlockProcessor(
			"ktr-entries",
			codeBlocks.createEntriesCodeBlock,
		);

		state.on(EVENTS.REFRESH_EVERYTHING, () => {
			this.jsonWriter.schedule();
		});
	}

	private async checkVaultCountStaleness() {
		if (
			this.data.stats?.wholeVaultWordCount !== undefined &&
			this.data.stats?.wholeVaultCharCount !== undefined
		) {
			const recentActivity = await getDB()
				.dailyActivity.orderBy("date")
				.reverse()
				.first();

			if (recentActivity) {
				const daysSinceLastActivity = moment().diff(
					moment(recentActivity.date),
					"days",
				);
				if (daysSinceLastActivity > 7) {
					this.data.stats.wholeVaultWordCount = undefined;
					this.data.stats.wholeVaultCharCount = undefined;
					await this.saveData(this.data);
				}
			}
		}
	}
	private async backupDataToVaultFolder(data: PluginData) {
		const backupConfig =
			data.settings.backupConfig || this.data.settings.backupConfig;

		// Check if backups are enabled
		if (!backupConfig.enabled) {
			return;
		}

		const folderPath = backupConfig.folderPath || ".keep-the-rhythm";
		const fileName = `backup-${formatDate(new Date())}-${data.schema}.json`;
		const backupPath = `${folderPath}/${fileName}`;
		const jsonData = JSON.stringify(data, null, 2);

		const folderExists = await this.app.vault.adapter.exists(folderPath);

		if (!folderExists) {
			await this.app.vault.adapter.mkdir(folderPath);
		}

		const filesOnBackupsFolder =
			await this.app.vault.adapter.list(folderPath);
		const backupFiles = filesOnBackupsFolder.files.filter((f) =>
			f.endsWith(".json"),
		);

		// Clean backups based on user preference
		const maxBackups = backupConfig.maxNumberOfBackups || 3;
		if (backupFiles.length >= maxBackups) {
			await this.cleanOlderBackups(backupFiles, maxBackups);
		}

		// This if runs if the user has data from previous schemas, checking
		// every backup to see if the data was already backed up and saving it otherwise.
		if (data.schema !== "0.3") {
			// Compare against all existing backups
			for (const filePath of backupFiles) {
				try {
					if (!(await this.app.vault.adapter.exists(filePath))) {
						return;
					}
					const contents =
						await this.app.vault.adapter.read(filePath);
					if (contents && contents === jsonData) {
						return;
					}
				} catch {
					return null;
				}
			}
			// No identical backup found, save new one
			await this.app.vault.adapter.write(backupPath, jsonData);
			new Notice("KTR: New backup saved.");
		} else {
			await this.app.vault.adapter.write(backupPath, jsonData);
			new Notice("KTR: First backup created.");
		}
	}

	private async cleanOlderBackups(backupPaths: string[], maxBackups: number) {
		for (const path of planBackupPrune(backupPaths, maxBackups)) {
			if (!(await this.app.vault.adapter.exists(path))) {
				console.warn(`File already missing: ${path}`);
				continue;
			}
			await this.app.vault.adapter.remove(path);
		}
	}

	/** Deletes backups beyond `backupConfig.maxNumberOfBackups` right
	 * now, without waiting for the next backup to be written. */
	public async pruneBackups(): Promise<number> {
		const backupConfig = this.data.settings.backupConfig;
		if (!backupConfig?.enabled) return 0;
		const folderPath = backupConfig.folderPath || ".keep-the-rhythm";
		if (!(await this.app.vault.adapter.exists(folderPath))) return 0;
		const listing = await this.app.vault.adapter.list(folderPath);
		const doomed = planBackupPrune(
			listing.files,
			backupConfig.maxNumberOfBackups || 3,
		);
		for (const path of doomed) {
			await this.app.vault.adapter.remove(path);
		}
		if (doomed.length > 0) {
			new Notice(
				`KTR: Deleted ${doomed.length} old backup${doomed.length === 1 ? "" : "s"}.`,
			);
		}
		return doomed.length;
	}

	/** Backup files in the configured folder, newest first. */
	public async listBackups(): Promise<string[]> {
		const folderPath =
			this.data.settings.backupConfig?.folderPath || ".keep-the-rhythm";
		if (!(await this.app.vault.adapter.exists(folderPath))) return [];
		const listing = await this.app.vault.adapter.list(folderPath);
		return sortBackupPaths(listing.files);
	}

	/** Replaces current data with a backup file. The current data is
	 * backed up first, so a restore is reversible. Returns false when
	 * the file cannot be read or is not a restorable backup. */
	public async restoreFromBackup(path: string): Promise<boolean> {
		let parsed: unknown;
		try {
			parsed = JSON.parse(await this.app.vault.adapter.read(path));
		} catch {
			new Notice("Ktr: Could not read that backup file.");
			return false;
		}
		if (!isRestorableBackup(parsed)) {
			new Notice("Ktr: That file is not a valid backup.");
			return false;
		}
		try {
			await this.backupDataToVaultFolder(this.data);
		} catch (err) {
			console.error("KTR Error backing up before restore: ", err);
		}
		this.data = parsed;
		await initDatabase();
		await this.initializeDataFromJSON(parsed);
		await this.saveData(this.data);
		state.emit(EVENTS.REFRESH_EVERYTHING);
		new Notice("Ktr: Restore complete.");
		return true;
	}

	/** Computes the recap of any year, with the year before to compare. */
	private async loadYearRecap(year: number): Promise<RecapView> {
		await events.flushNow();
		const currentYear = Number(state.today.slice(0, 4));
		const table = getDB().dailyActivity;
		const [oldest, rows, previousRows] = await Promise.all([
			table.orderBy("date").first(),
			table
				.where("date")
				.between(`${year}-01-01`, `${year}-12-31`, true, true)
				.toArray(),
			table
				.where("date")
				.between(`${year - 1}-01-01`, `${year - 1}-12-31`, true, true)
				.toArray(),
		]);
		const isCurrentYear = year >= currentYear;
		return {
			recap: computeYearRecap(
				rows,
				year,
				this.data.stats?.daysWithCompletedGoal,
			),
			previousWords: previousYearWords(
				previousRows,
				oldest?.date,
				year,
				isCurrentYear ? state.today.slice(5) : "12-31",
			),
			firstYear: Math.min(
				Number(oldest?.date.slice(0, 4) ?? currentYear),
				currentYear,
			),
			isCurrentYear,
		};
	}

	/** Shows a recap of the current (plugin) year's writing stats and
	 * returns it (the return value makes the flow testable in E2E). */
	public async showYearRecap() {
		const view = await this.loadYearRecap(Number(state.today.slice(0, 4)));
		new YearRecapModal(
			this.app,
			view,
			this.data.settings.heatmapConfig,
			(year) => this.loadYearRecap(year),
			async () => ({
				notes: this.app.vault.getMarkdownFiles().length,
				words: await getWholeVaultCount(
					Unit.WORD,
					this.app.vault,
					this.data.settings.enabledLanguages,
				),
			}),
		).open();
		return view.recap;
	}

	/** Removes every entry recorded today. Notes are not touched. */
	public async deleteTodayEntries(): Promise<void> {
		await events.flushNow();
		await getDB().dailyActivity.where("date").equals(state.today).delete();
		invalidateAll();
		state.setCurrentActivity(null);
		if (this.data.stats) {
			this.data.stats.daysWithCompletedGoal = (
				this.data.stats.daysWithCompletedGoal ?? []
			).filter((day) => day !== state.today);
			// Recounted from the notes the next time it is needed.
			this.data.stats.wholeVaultWordCount = undefined;
			this.data.stats.wholeVaultCharCount = undefined;
		}
		state.emit(EVENTS.REFRESH_EVERYTHING);
		await this.saveDataToJSON();
		new Notice("Ktr: Today's entries were deleted.");
	}

	public async openRestoreBackupModal(): Promise<void> {
		new RestoreBackupModal(this.app, await this.listBackups(), (path) => {
			void this.restoreFromBackup(path);
		}).open();
	}

	private async migrateDataFromJSON(loadedData: unknown) {
		const previousStats = migrateDataFromOldFormat(loadedData as OldFormat);
		this.data.stats = previousStats.stats;
		this.data.schema = "0.2";

		if (this.data.stats) {
			await getDB().dailyActivity.bulkAdd(this.data.stats.dailyActivity);
		}
	}

	private async initializeDataFromJSON(loadedData: PluginData) {
		if (loadedData.settings) {
			this.data.settings = deepMergeSettings(loadedData.settings);
		}
		if (loadedData.stats) {
			this.data.stats = loadedData.stats;

			const dailyActivitiesFromJSON =
				this.data.stats?.dailyActivity || [];

			try {
				/** BulkPut updates the records if they already exist! */
				await getDB().dailyActivity.bulkPut(dailyActivitiesFromJSON);
			} catch (error) {
				console.error(
					"Failed loading some data, contact the developer.",
					error,
				);
			}

			// After the DB is filled (previously ran before, so it saw nothing).
			await checkPreviousStreak();
		}
	}

	public applyColorStyles() {
		const containerStyle = this.app.workspace.containerEl.style;
		let light = undefined;
		let dark = undefined;

		if (this.data.settings?.heatmapConfig?.colors) {
			light = this.data.settings.heatmapConfig.colors?.light;
			dark = this.data.settings.heatmapConfig.colors?.dark;
		}

		if (light && dark) {
			for (let i = 0; i <= 4; i++) {
				const key = i as keyof ColorConfig;
				containerStyle.setProperty(`--light-${i}`, light[key]);
				containerStyle.setProperty(`--dark-${i}`, dark[key]);
			}
		}
	}

	private initializeCommands() {
		this.addRibbonIcon("calendar-days", "Keep the Rhythm", () => {
			void activateSidebarView();
		});

		this.addCommand({
			id: "open-keep-the-rhythm",
			name: "Open sidebar view",
			callback: () => {
				void activateSidebarView();
			},
		});

		this.addCommand({
			id: "add-ktr-manual-entry",
			name: "Add manual entry",
			callback: () => {
				new ManualEntryModal(state.plugin.app).open();
			},
		});

		this.addCommand({
			id: "show-year-recap",
			name: "Show year recap",
			callback: () => {
				void this.showYearRecap();
			},
		});

		this.addCommand({
			id: "delete-today-entries",
			name: "Delete all entries for today",
			callback: () => {
				new DeleteTodayModal(this.app, () => {
					void this.deleteTodayEntries();
				}).open();
			},
		});

		this.addCommand({
			id: "check-ktr-streak",
			name: "Check writing goal from previous days",
			callback: () => {
				void checkPreviousStreak();
			},
		});

		for (const command of CUSTOM_CODE_BLOCK_COMMANDS) {
			this.addCommand({
				id: command.id,
				name: `Insert KTR ${command.label} code block`,
				editorCallback: (editor) => {
					insertCustomCodeBlock(command.key, editor);
				},
			});
		}
	}

	private initializeEvents() {
		this.registerEvent(
			this.app.workspace.on("editor-change", (editor, info) => {
				if (!events.isWholeNoteEditor(info)) return;
				void events.handleEditorChange(editor, info, this);
			}),
		);
		this.registerEvent(
			this.app.vault.on("modify", (file: TAbstractFile) => {
				if (!(file instanceof TFile)) return;
				// An external edit to this plugin's own data.json (e.g. sync
				// from another device) is a settings merge, not a note edit.
				if (file.path === `${this.manifest.dir}/data.json`) {
					void this.onExternalSettingsChange();
					return;
				}
				void events.handleVaultModify(file);
			}),
		);
		// While a vault loads, Obsidian emits "create" for every existing
		// file. Listening before the layout is ready would count the whole
		// vault as words written today.
		this.app.workspace.onLayoutReady(() => {
			this.registerEvent(
				this.app.vault.on("create", (file: TAbstractFile) => {
					if (file instanceof TFile)
						void events.handleVaultCreate(file);
				}),
			);
		});
		this.registerEvent(
			this.app.vault.on("delete", (file: TAbstractFile) => {
				if (file instanceof TFile) void events.handleFileDelete(file);
			}),
		);
		this.registerEvent(
			this.app.vault.on(
				"rename",
				(file: TAbstractFile, oldPath: string) => {
					if (file instanceof TFile)
						void events.handleFileRename(file, oldPath);
				},
			),
		);
		this.registerEvent(
			this.app.workspace.on("file-open", (file) => {
				if (file) void events.handleFileOpen(file);
			}),
		);
	}

	// #endregion

	// #region Unloading

	onunload(): void {
		void this.cleanupOnUnload();
	}

	private async cleanupOnUnload(): Promise<void> {
		// Serialized through the same chain as loadInitialData, and every
		// step is guarded so a failing flush/backup/close neither skips
		// the remaining cleanup nor rejects the chain.
		await enqueueLifecycle(async () => {
			try {
				await events.flushNow();
			} catch (err) {
				console.error("KTR Error flushing changes on unload:", err);
			}

			// Flush pending debounced saves instead of discarding them.
			try {
				await this.jsonWriter.flush();
			} catch (err) {
				console.error("KTR Error flushing saves on unload:", err);
			}
			try {
				await this.backupDataToVaultFolder(this.data);
			} catch (err) {
				console.error("KTR Error creating backup on unload:", err);
			}

			try {
				invalidateAll();
			} catch (err) {
				console.error("KTR Error invalidating caches on unload:", err);
			}
			try {
				closeDB();
			} catch (err) {
				console.error("KTR Error closing DB on unload:", err);
			}
		});
	}

	// #endregion

	private externalChangeInFlight = false;

	async onExternalSettingsChange() {
		if (this.externalChangeInFlight) return;
		this.externalChangeInFlight = true;
		try {
			const newData = (await this.loadData()) as PluginData;

			if (JSON.stringify(newData) == JSON.stringify(this.data)) {
				return;
			}

			// Match by date + filePath, never by Dexie id (auto-incremented
			// independently per device). Incoming ids are stripped.
			const localRows = await getDB().dailyActivity.toArray();
			const { upserts, removes } = mergeDailyActivities(
				localRows,
				newData.stats?.dailyActivity ?? [],
			);
			for (const upsert of upserts) {
				const existing = await getDB()
					.dailyActivity.where("[date+filePath]")
					.equals([upsert.date, upsert.filePath])
					.first();
				await getDB()
					.dailyActivity.put({ ...upsert, id: existing?.id });
			}
			for (const remove of removes) {
				await getDB()
					.dailyActivity.where("[date+filePath]")
					.equals([remove.date, remove.filePath])
					.delete();
			}

			// Keep the in-memory stats in sync with the DB just written;
			// otherwise they stay stale until the next saveDataToJSON.
			if (
				(upserts.length > 0 || removes.length > 0) &&
				this.data.stats
			) {
				this.data.stats.dailyActivity =
					await getDB().dailyActivity.toArray();
			}

			/** Assign new external settings*/
			if (this.data.settings !== newData.settings) {
				this.data.settings = deepMergeSettings(newData.settings);
			}

			const prevDays = this.data.stats?.daysWithCompletedGoal ?? [];
			const mergedDays = mergeDaysWithCompletedGoal(
				prevDays,
				newData.stats?.daysWithCompletedGoal,
			);
			if (this.data.stats) {
				this.data.stats.daysWithCompletedGoal = mergedDays;
			}

			if (
				upserts.length > 0 ||
				removes.length > 0 ||
				mergedDays.length !== prevDays.length
			) {
				invalidateAll();
				state.emit(EVENTS.REFRESH_EVERYTHING);
			}
		} catch (error) {
			console.error("Error in onExternalSettingsChange:", error);
		} finally {
			this.externalChangeInFlight = false;
		}
	}

	// #region SAVING DATA

	private async saveDataToJSON() {
		const dailyActivityDB = await getDB().dailyActivity.toArray();

		this.data.stats = {
			...this.data.stats,
			dailyActivity: dailyActivityDB,
		};

		await this.saveData(this.data);
	}

	public async updateCurrentStreak(increase: boolean) {
		if (!this.data.stats) return;

		const { days, changed } = updateStreakDays(
			this.data.stats.daysWithCompletedGoal,
			state.today,
			increase,
		);
		if (!changed) return; // no real change: do not rewrite data.json (1.4)
		this.data.stats.daysWithCompletedGoal = days;
		this.jsonWriter.schedule();
	}

	public async updateAndSaveEverything() {
		this.jsonWriter.schedule();
		await this.jsonWriter.flush();
		invalidateAll();
		state.setToday(); // already refreshes everything
	}

	/** Debounced, serialized save through the shared writer (1.4). */
	public quietSave(): void {
		this.jsonWriter.schedule();
	}

	// #endregion
}
