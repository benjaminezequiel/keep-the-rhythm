import { DailyActivity } from "@/db/types";
import { formatDate, shiftedDate } from "@/utils/dateUtils";
import type KeepTheRhythm from "@/main";

/** Configured day-start hour (0-23), defaulting to 0 before the plugin
 * is set or when the setting is absent from old data.json files. */
export function getDayStartHour(): number {
	const hour = state.plugin?.data?.settings?.dayStartHour;
	return typeof hour === "number" && hour >= 0 && hour <= 23 ? hour : 0;
}

/** The plugin's "today", honouring the dayStartHour setting. */
export function effectiveToday(): string {
	return formatDate(shiftedDate(new Date(), getDayStartHour()));
}

export const EVENTS = {
	/**
	 * Queries everything from DB again
	 */
	REFRESH_EVERYTHING: "REFRESH_EVERYTHING",

	/**
	 * Only refreshes today, meaning data from previous days is not updated;
	 * Only triggered when it's clear that only today's data changed.
	 */
	REFRESH_TODAY: "REFRESH_TODAY",
} as const;

export type PluginEvent = (typeof EVENTS)[keyof typeof EVENTS];

/** Payload per event. No payloads today; extend here to add one. */
export interface PluginEventMap {
	[EVENTS.REFRESH_EVERYTHING]: [];
	[EVENTS.REFRESH_TODAY]: [];
}

export type PluginEventListener<K extends PluginEvent> = (
	...args: PluginEventMap[K]
) => void;

export class PluginState {
	/**
	 * Allows access of data/functions from plugin class and Obsidian by React components
	 * */
	private _plugin!: KeepTheRhythm;

	get plugin() {
		return this._plugin;
	}

	setPlugin(plugin: KeepTheRhythm) {
		this._plugin = plugin;
	}

	/****************************************************************************************/

	/** Global string used for the current date
	 * FUTURE: add a setting to change date format!
	 */
	private _today: string = formatDate(new Date());
	get today() {
		return this._today;
	}
	setToday() {
		this._today = effectiveToday();

		/** Everything is updated on day change to ensure components have the current dates and etc. */
		this.emit(EVENTS.REFRESH_EVERYTHING);
	}

	/****************************************************************************************/

	public _currentFileActivity: DailyActivity | null = null;

	private _reachedGoalToday: boolean = false;

	private _events: Partial<
		Record<PluginEvent, PluginEventListener<PluginEvent>[]>
	> = {};

	get reachedGoalToday() {
		return this._reachedGoalToday;
	}

	get currentActivity() {
		return this._currentFileActivity;
	}

	setReachedGoalToday(newValue: boolean) {
		this._reachedGoalToday = newValue;
	}

	setCurrentActivity(activity: DailyActivity | null) {
		this._currentFileActivity = activity;
	}

	on<K extends PluginEvent>(event: K, listener: PluginEventListener<K>): void {
		const listeners = (this._events[event] ?? []) as PluginEventListener<K>[];
		listeners.push(listener);
		this._events[event] = listeners;
	}
	off<K extends PluginEvent>(
		event: K,
		listener: PluginEventListener<K>,
	): void {
		const listeners = this._events[event];
		if (!listeners) return;
		this._events[event] = listeners.filter((i) => i !== listener);
	}

	emit<K extends PluginEvent>(event: K, ...args: PluginEventMap[K]): void {
		const listeners = this._events[event];
		if (!listeners?.length) return;

		const snapshot = [...listeners] as Array<(...a: never[]) => void>;

		void Promise.resolve().then(() => {
			for (const listener of snapshot) {
				try {
					listener(...args);
				} catch (error) {
					console.error(`KTR listener failed for ${event}`, error);
				}
			}
		});
	}
}

export const state = new PluginState();
