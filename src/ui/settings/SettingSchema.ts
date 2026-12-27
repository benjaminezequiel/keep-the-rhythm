import type { Settings } from "@/defs/types";

export interface SettingItem {
	key: string;
	type: "toggle" | "number" | "dropdown" | "date" | "custom";
	title: string;
	description?: string;
	placeholder?: string;
	options?: Record<string, string>;
	visibleWhen?: Record<string, boolean | string[]>;
}

export interface SettingsSection {
	id: string;
	title: string;
	settings: SettingItem[];
}

export type SettingsSchema = {
	sections: SettingsSection[];
};

export function getByPath(obj: Settings, path: string): unknown {
	return path.split(".").reduce<unknown>((acc, key) => {
		if (typeof acc !== "object" || acc === null) return undefined;
		return (acc as Record<string, unknown>)[key];
	}, obj);
}

// This has to change the whole object cause mutating nested properties won't trigger rerenders for the relevant components
export function setByPath(obj: Settings, path: string, value: unknown): void {
	const keys = path.split(".");
	const last = keys.pop();
	if (!last) return;

	// Walk and copy the object chain to maintain immutability
	let target: Record<string, unknown> = obj as unknown as Record<
		string,
		unknown
	>;
	const parents: Record<string, unknown>[] = [];
	for (const key of keys) {
		parents.push(target);
		const child = target[key];
		target[key] =
			typeof child === "object" && child !== null ? { ...child } : {};
		target = target[key] as Record<string, unknown>;
	}

	target[last] = value;

	// Re-assign references back up the chain
	for (let i = keys.length - 1; i >= 0; i--) {
		const parent = parents[i];
		const child = parent[keys[i]];
		if (typeof child === "object" && child !== null) {
			parent[keys[i]] = { ...child };
		}
	}
}

export const SETTINGS_SCHEMA: SettingsSchema = {
	sections: [
		{
			id: "general",
			title: "General",
			settings: [
				{
					key: "preferredUnit",
					type: "dropdown",
					title: "Preferred Unit",
					options: { WORD: "Words", CHAR: "Characters" },
				},
				{
					key: "enabledLanguages",
					type: "custom",
					title: "Enabled Languages",
					description: "Writing systems to count.",
				},
				{
					key: "dailyWritingGoal",
					type: "number",
					title: "Writing Goal",
					description: "Words per day.",
					placeholder: "500",
				},
				{
					key: "ignoreComments",
					type: "toggle",
					title: "Don't count comments",
					description:
						"Skips text inside %% comments %%. Past days stay the same.",
				},
				{
					key: "ignoreTasks",
					type: "toggle",
					title: "Don't count tasks",
					description:
						'Skips lines like "- [ ] buy milk". Past days stay the same.',
				},
				{
					key: "ignoreDeletedFiles",
					type: "toggle",
					title: "Ignore deleted files",
					description:
						"Deleting a file won't lower your daily count.",
				},
				{
					key: "dayStartHour",
					type: "number",
					title: "Day starts at hour",
					description:
						"From 0 to 23. Anything written earlier counts for the day before.",
					placeholder: "0",
				},
				{
					key: "excludedPaths",
					type: "custom",
					title: "Excluded paths",
					description:
						"One regular expression per line. Matching files are not counted.",
				},
			],
		},
		{
			id: "heatmaps",
			title: "Heatmaps",
			settings: [
				{
					key: "heatmapNavigation",
					type: "toggle",
					title: "Clicking a Cell Opens its Daily Note",
				},
				{
					key: "heatmapConfig.roundCells",
					type: "toggle",
					title: "Rounded Cells",
				},
				{
					key: "heatmapConfig.hideMonthLabels",
					type: "toggle",
					title: "Hide Month Labels",
				},
				{
					key: "heatmapConfig.hideWeekdayLabels",
					type: "toggle",
					title: "Hide Weekday Labels",
				},
				{
					key: "heatmapConfig.alignLeft",
					type: "toggle",
					title: "Align heatmap cells to the left",
				},
				{
					key: "heatmapConfig.startDate",
					type: "date",
					title: "Custom Start Date",
				},
				{
					key: "heatmapConfig.numberOfWeeks",
					type: "number",
					title: "Default number of weeks displayed",
				},
				{
					key: "heatmapConfig.intensityMode",
					type: "custom",
					title: "Coloring Mode",
				},
				{
					key: "heatmapConfig.intensityStops",
					type: "custom",
					title: "Intensity thresholds",
					description: "Counts at which a cell gets darker.",
				},

				{
					key: "heatmapConfig.colors[light]",
					type: "custom",
					title: "Light Theme Colors",
				},
				{
					key: "heatmapConfig.colors[dark]",
					type: "custom",
					title: "Dark Theme Colors",
				},
			],
		},
		{
			id: "sidebar",
			title: "Sidebar",
			settings: [
				{
					key: "sidebarConfig.visibility.showSlots",
					type: "toggle",
					title: "Show overview",
				},
				{
					key: "sidebarConfig.visibility.showEntries",
					type: "toggle",
					title: "Show today's entries",
				},
				{
					key: "sidebarConfig.visibility.showHeatmap",
					type: "toggle",
					title: "Show heatmap",
				},
			],
		},
		{
			id: "backup",
			title: "Backup",
			settings: [
				{
					key: "backupConfig.enabled",
					type: "toggle",
					title: "Automatic Backups",
					description:
						"Turning this off keeps the backups you already have.",
				},
				{
					key: "backupConfig.folderPath",
					type: "custom",
					title: "Backup Folder Path",
					description: "Relative to the vault.",
					placeholder: ".keep-the-rhythm",
					visibleWhen: { "backupConfig.enabled": true },
				},
				{
					key: "backupConfig.maxNumberOfBackups",
					type: "number",
					title: "Maximum Number of Backups",
					description: "Older ones are deleted.",
					placeholder: "3",
					visibleWhen: { "backupConfig.enabled": true },
				},
				{
					key: "backupConfig.actions",
					type: "custom",
					title: "Backup Actions",
					visibleWhen: { "backupConfig.enabled": true },
				},
			],
		},
	],
};
