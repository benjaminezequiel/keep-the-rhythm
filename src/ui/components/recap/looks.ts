import { DEFAULT_SETTINGS, type HeatmapConfig } from "@/defs/types";

/** Key colors to choose from, next to the user's own. */
export const KEY_COLORS = [
	{ name: "Blue", light: "#2563eb", dark: "#60a5fa" },
	{ name: "Purple", light: "#7c3aed", dark: "#a78bfa" },
	{ name: "Pink", light: "#db2777", dark: "#f472b6" },
	{ name: "Orange", light: "#ea580c", dark: "#fb923c" },
	{ name: "Gray", light: "#404040", dark: "#d4d4d4" },
] as const;

export type KeyColor = (typeof KEY_COLORS)[number];

/** The config with its colors replaced by shades of one. Empty days keep
 * their color. */
export function withKeyColor(
	config: HeatmapConfig,
	key: KeyColor | null,
): HeatmapConfig {
	if (!key) return config;
	const own = config.colors ?? DEFAULT_SETTINGS.heatmapConfig.colors!;
	const shades = (color: string, empty: string) => {
		const mix = (percent: number) =>
			`color-mix(in srgb, ${color} ${percent}%, ${empty})`;
		return { 0: empty, 1: mix(35), 2: mix(55), 3: mix(78), 4: color };
	};
	return {
		...config,
		colors: {
			light: shades(key.light, own.light[0]),
			dark: shades(key.dark, own.dark[0]),
		},
	};
}

/** Shapes for the dots. Each path fits a box from -1 to 1. `LiquidDots` has
 * the same shapes as distances, in this order. */
export const DOT_SHAPES = [
	{
		id: "circle",
		name: "Circles",
		path: "M-1 0A1 1 0 0 1 1 0A1 1 0 0 1-1 0Z",
	},
	{
		id: "square",
		name: "Squares",
		path: "M-.75-1H.75A.25.25 0 0 1 1-.75V.75A.25.25 0 0 1 .75 1H-.75A.25.25 0 0 1-1 .75V-.75A.25.25 0 0 1-.75-1Z",
	},
	{ id: "diamond", name: "Diamonds", path: "M0-1L1 0L0 1L-1 0Z" },
	{
		id: "hexagon",
		name: "Hexagons",
		path: "M0-1L.866-.5V.5L0 1L-.866 .5V-.5Z",
	},
	{
		id: "plus",
		name: "Pluses",
		path: "M-.36-1H.36V-.36H1V.36H.36V1H-.36V.36H-1V-.36H-.36Z",
	},
	{
		id: "sparkle",
		name: "Sparkles",
		path: "M0-1A1 1 0 0 0 1 0A1 1 0 0 0 0 1A1 1 0 0 0-1 0A1 1 0 0 0 0-1Z",
	},
	{
		id: "heart",
		name: "Hearts",
		path: "M0 .917L.833 .083A.589.589 0 0 0 0-.75A.589.589 0 0 0-.833 .083Z",
	},
] as const;

export type DotShape = (typeof DOT_SHAPES)[number]["id"];

export const defaultShape = (config: HeatmapConfig): DotShape =>
	config.roundCells ? "circle" : "square";
