import { describe, expect, it, afterEach } from "@jest/globals";
import {
	createDailyNoteViaPlugin,
	getCorePluginSettings,
} from "../src/utils/windowUtility";

function setInternalPlugins(plugins: Record<string, unknown>) {
	(window as unknown as { app: unknown }).app = {
		internalPlugins: {
			getPluginById: (id: string) => plugins[id],
		},
	};
}

afterEach(() => {
	delete (window as unknown as { app?: unknown }).app;
});

describe("createDailyNoteViaPlugin", () => {
	it("delegates to the Daily Notes instance when enabled", async () => {
		const file = { path: "2026-12-22.md" };
		setInternalPlugins({
			"daily-notes": {
				enabled: true,
				instance: {
					options: { folder: "journal" },
					createDailyNote: async (date: Date) => {
						expect(date.getFullYear()).toBe(2026);
						return file;
					},
				},
			},
		});
		await expect(
			createDailyNoteViaPlugin(new Date(2026, 11, 22)),
		).resolves.toBe(file);
		expect(getCorePluginSettings("daily-notes")).toEqual({ folder: "journal" });
	});

	it("returns null when disabled, missing, or throwing", async () => {
		setInternalPlugins({
			"daily-notes": {
				enabled: false,
				instance: { createDailyNote: async () => ({}) },
			},
		});
		await expect(
			createDailyNoteViaPlugin(new Date()),
		).resolves.toBeNull();

		setInternalPlugins({});
		await expect(
			createDailyNoteViaPlugin(new Date()),
		).resolves.toBeNull();

		setInternalPlugins({
			"daily-notes": {
				enabled: true,
				instance: {
					createDailyNote: async () => {
						throw new Error("boom");
					},
				},
			},
		});
		await expect(
			createDailyNoteViaPlugin(new Date()),
		).resolves.toBeNull();
	});
});
