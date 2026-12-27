import { moment as _moment } from "obsidian";

const moment = _moment as unknown as typeof _moment.default;

interface CorePluginSettings {
	options?: unknown;
	createDailyNote?: (date: Date) => Promise<unknown>;
}

interface InternalPlugins {
	getPluginById(pluginId: string):
		| (CorePluginSettings & { enabled?: boolean; instance?: CorePluginSettings })
		| undefined;
}

interface ObsidianWindow {
	app: { internalPlugins: InternalPlugins };
}

export function getCorePluginSettings(pluginId: string): unknown {
	const plugin = (window as unknown as ObsidianWindow).app.internalPlugins.getPluginById(
		pluginId,
	);
	if (plugin?.enabled) {
		return plugin.instance?.options;
	}
	return undefined;
}

/** Creates a daily note through the Daily Notes core plugin so its
 * template is applied. Returns null when the plugin is disabled or the
 * API is unavailable, so callers can fall back to a plain vault create. */
export async function createDailyNoteViaPlugin(
	date: Date,
): Promise<unknown> {
	try {
		const plugin = (
			window as unknown as ObsidianWindow
		).app.internalPlugins.getPluginById("daily-notes");
		if (plugin?.enabled && typeof plugin.instance?.createDailyNote === "function") {
			return await plugin.instance.createDailyNote(date);
		}
	} catch {
		// Fall through to the caller's fallback.
	}
	return null;
}

/** Fills in a daily note template for `date`, with the placeholders the
 * Daily Notes core plugin supports. `{{date}}` is the note's own day, not
 * the day it was created on; `{{time}}` is the current time. */
export function renderDailyNoteTemplate(
	template: string,
	date: string,
	title: string,
): string {
	const day = moment(date, "YYYY-MM-DD");
	return template
		.replace(/{{\s*title\s*}}/gi, () => title)
		.replace(/{{\s*date\s*(?::([^}]+))?}}/gi, (_, format?: string) =>
			day.format(format?.trim() || "YYYY-MM-DD"),
		)
		.replace(/{{\s*time\s*(?::([^}]+))?}}/gi, (_, format?: string) =>
			moment().format(format?.trim() || "HH:mm"),
		);
}
