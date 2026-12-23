import { VIEW_TYPE } from "@/ui/views/PluginView";

import { state } from "./pluginState";
import { getDB } from "@/db/db";
import { Editor, MarkdownView, Notice } from "obsidian";
import {
	CustomCodeBlockType,
	getCustomCodeBlockTemplate,
} from "@/core/codeBlockTemplates";
import { findCompletedDays } from "@/core/streak";

/**
 * Re-checks previous days against the daily goal and adds any completed
 * days that are not recorded yet. Uses day totals of deltas (excluding
 * `wordCountStart`) with `>=`, matching the live check. Never removes days.
 */
export async function checkPreviousStreak() {
	const data = state.plugin.data;

	if (!data.settings || !data.stats) return;

	const activities = await getDB().dailyActivity.toArray();
	const completed = findCompletedDays(
		activities,
		data.settings.dailyWritingGoal,
		data.stats.daysWithCompletedGoal,
	);
	if (completed.length === 0) return;

	data.stats.daysWithCompletedGoal = [
		...(data.stats.daysWithCompletedGoal ?? []),
		...completed,
	];
	// Persist the recovered days; without this they only live in memory
	// until the next typing/settings change schedules a save.
	state.plugin.quietSave();
}

export function insertCustomCodeBlock(
	type: CustomCodeBlockType,
	editor?: Editor,
) {
	const activeEditor =
		editor ??
		state.plugin.app.workspace.getActiveViewOfType(MarkdownView)?.editor;

	if (!activeEditor) {
		new Notice("KTR: Open a markdown file to insert a code block.");
		return;
	}

	activeEditor.replaceSelection(`${getCustomCodeBlockTemplate(type)}\n`);
}

/**
 * @function activateSidebarView opens the SIDEBAR plugin view
 */
export async function activateSidebarView() {
	const leaf = await state.plugin.app.workspace.ensureSideLeaf(
		VIEW_TYPE,
		"right",
		{
			active: true,
			reveal: true,
			split: true,
		},
	);

	if (leaf) {
		state.plugin.app.workspace.setActiveLeaf(leaf, {
			focus: true,
		});
	}
}
