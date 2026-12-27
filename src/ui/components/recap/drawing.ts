import type { ColorConfig, HeatmapConfig } from "@/defs/types";
import { DEFAULT_SETTINGS, HeatmapColorModes } from "@/defs/types";
import { getCellIntensityLevel } from "../Heatmap";
import { DOT_SHAPES, type DotShape } from "./looks";

/** Paints one dot per value, in rows, each as large as its value. The same
 * as `LiquidDots` with values, when nothing moves. */
export function drawValueDots(
	context: CanvasRenderingContext2D,
	color: string,
	values: number[],
	{
		left,
		top,
		pitch,
		columns,
		shape,
	}: {
		left: number;
		top: number;
		pitch: number;
		columns: number;
		shape: DotShape;
	},
) {
	const path = new Path2D(DOT_SHAPES.find(({ id }) => id === shape)?.path);
	context.fillStyle = color;
	values.forEach((value, i) => {
		const x = left + ((i % columns) + 0.5) * pitch;
		const y = top + (Math.floor(i / columns) + 0.5) * pitch;
		const radius = pitch * (0.07 + 0.37 * value);
		context.globalAlpha = 0.3 + 0.7 * value;
		context.save();
		context.translate(x, y);
		context.scale(radius, radius);
		context.fill(path);
		context.restore();
	});
	context.globalAlpha = 1;
}

export const getPalette = (
	config: HeatmapConfig,
	isDark: boolean,
): ColorConfig => {
	const colors = config.colors ?? DEFAULT_SETTINGS.heatmapConfig.colors!;
	return isDark ? colors.dark : colors.light;
};

/** Paints one heatmap cell in the color it has on screen. */
export function drawCell(
	context: CanvasRenderingContext2D,
	palette: ColorConfig,
	config: HeatmapConfig,
	count: number,
	left: number,
	top: number,
	size: number,
) {
	const intensity = getCellIntensityLevel(count, config);
	const hasLevels =
		config.intensityMode === HeatmapColorModes.STOPS ||
		config.intensityMode === HeatmapColorModes.SOLID;
	const fill = (color: string, alpha: number) => {
		context.globalAlpha = alpha;
		context.fillStyle = color;
		context.beginPath();
		context.roundRect(
			left,
			top,
			size,
			size,
			config.roundCells ? size / 2 : size * 0.3,
		);
		context.fill();
		context.globalAlpha = 1;
	};
	if (hasLevels) {
		fill(palette[intensity as keyof ColorConfig], 1);
	} else {
		fill(palette[0], 1);
		if (intensity > 0) fill(palette[4], intensity / 100);
	}
}
