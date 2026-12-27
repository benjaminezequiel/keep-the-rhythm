import type { RecapView } from "@/core/yearRecap";
import { formatDistance, lineLength } from "@/core/recapEstimates";
import type { HeatmapConfig } from "@/defs/types";
import { formatDate } from "@/utils/dateUtils";
import { monthNames } from "../../texts";
import { drawCell, getPalette } from "./drawing";
import {
	DEFAULT_FONT_SIZE,
	averageMonth,
	compact,
	days,
	formatDay,
	hourNames,
	longWeekday,
	peakIndex,
	words,
	type VaultTotals,
} from "./parts";

const WIDTH = 1080;
const HEIGHT = 1080;
const MARGIN = 48;
const PADDING = 36;
const INNER = WIDTH - MARGIN * 2;
/** The same on every side of a number and its label. */
const TILE_PADDING = 30;
const TILE_HEIGHT = TILE_PADDING * 2 + 68;

/** Draws the year as a square image, in the colors of the theme that
 * `element` is shown in. Note names are left out, since it is for sharing. */
export function drawRecapImage(
	element: HTMLElement,
	view: RecapView,
	heatmapConfig: HeatmapConfig,
	vaultName: string,
	vaultTotals: VaultTotals | null,
): Promise<Blob> {
	const { recap } = view;
	const doc = element.ownerDocument;
	const canvas = createEl("canvas");
	canvas.width = WIDTH;
	canvas.height = HEIGHT;
	const context = canvas.getContext("2d");
	const style = doc.defaultView?.getComputedStyle(element);
	if (!context || !style) return Promise.reject(new Error("No canvas"));

	const css = (name: string) => style.getPropertyValue(name).trim();
	const background = css("--background-primary");
	const textColor = css("--text-normal");
	const mutedColor = css("--text-muted");
	const lineColor = css("--background-modifier-border");
	const palette = getPalette(
		heatmapConfig,
		doc.body.classList.contains("theme-dark"),
	);

	const text = (
		content: string,
		x: number,
		y: number,
		size: number,
		{
			color = textColor,
			weight = 400,
			align = "left",
			maxWidth = INNER - PADDING * 2,
		}: {
			color?: string;
			weight?: number;
			align?: CanvasTextAlign;
			maxWidth?: number;
		} = {},
	) => {
		context.fillStyle = color;
		context.textAlign = align;
		context.font = `${weight} ${size}px ${style.fontFamily}`;
		let shown = content;
		while (
			shown.length > 1 &&
			context.measureText(shown).width > maxWidth
		) {
			shown = `${shown.replace(/…$/, "").slice(0, -1)}…`;
		}
		context.fillText(shown, x, y);
		return context.measureText(shown).width;
	};
	const line = (x1: number, y1: number, x2: number, y2: number) => {
		context.strokeStyle = lineColor;
		context.lineWidth = 2;
		context.beginPath();
		context.moveTo(x1, y1);
		context.lineTo(x2, y2);
		context.stroke();
	};

	context.fillStyle = background;
	context.fillRect(0, 0, WIDTH, HEIGHT);

	const left = MARGIN;
	const right = WIDTH - MARGIN;
	const x = left + PADDING;

	context.save();
	context.beginPath();
	context.roundRect(left, MARGIN, INNER, HEIGHT - MARGIN * 2, 28);
	context.clip();

	const heroBottom = MARGIN + 132;
	text(`Keep the Rhythm ${recap.year} Recap`, x, MARGIN + 62, 38, {
		weight: 600,
	});
	text(`${vaultName}, ${words(recap.totalWords)}`, x, MARGIN + 104, 26, {
		color: mutedColor,
	});
	line(left, heroBottom, right, heroBottom);

	// Key numbers, in rows of four
	const tileWidth = INNER / 4;
	const drawTiles = (
		tiles: [string, string][],
		tilesTop: number,
		tilesEnd: number,
	) =>
		tiles.forEach(([value, label], i) => {
			const tileLeft = left + i * tileWidth;
			if (i > 0) line(tileLeft, tilesTop, tileLeft, tilesEnd);
			const maxWidth = tileWidth - TILE_PADDING - 12;
			text(
				value,
				tileLeft + TILE_PADDING,
				tilesTop + TILE_PADDING + 27,
				36,
				{
					weight: 600,
					maxWidth,
				},
			);
			text(
				label,
				tileLeft + TILE_PADDING,
				tilesTop + TILE_PADDING + 67,
				24,
				{
					color: mutedColor,
					maxWidth,
				},
			);
		});
	const tilesBottom = heroBottom + TILE_HEIGHT;
	drawTiles(
		[
			[days(recap.activeDays), "Written"],
			[days(recap.longestStreak), "Longest streak"],
			[hourNames[peakIndex(recap.hours)], "Busiest hour"],
			[longWeekday(peakIndex(recap.weekdays)), "Busiest weekday"],
		],
		heroBottom,
		tilesBottom,
	);
	line(left, tilesBottom, right, tilesBottom);

	// Every day
	const weeks = 53;
	const pitch = (INNER - PADDING * 2) / weeks;
	const date = new Date(recap.year, 0, 1);
	for (let i = 0; date.getFullYear() === recap.year; i++) {
		drawCell(
			context,
			palette,
			heatmapConfig,
			recap.days[formatDate(date)] ?? 0,
			x + Math.floor(i / 7) * pitch,
			tilesBottom + PADDING + (i % 7) * pitch,
			pitch * 0.82,
		);
		date.setDate(date.getDate() + 1);
	}
	const heatmapBottom = Math.round(tilesBottom + PADDING * 2 + pitch * 7);
	line(left, heatmapBottom, right, heatmapBottom);

	// Months
	const monthsBottom = HEIGHT - MARGIN - TILE_HEIGHT;
	const highest = Math.max(...recap.months, 1);
	const scaleWidth = 96;
	const columnWidth = (INNER - PADDING * 2 - scaleWidth) / 12;
	const base = monthsBottom - 68;
	const room = base - heatmapBottom - PADDING;
	recap.months.forEach((value, i) => {
		const barHeight = (Math.max(value, 0) / highest) * room;
		context.globalAlpha = value === highest ? 1 : 0.45;
		context.fillStyle = palette[4];
		context.beginPath();
		context.roundRect(
			x + i * columnWidth + 6,
			base - barHeight,
			columnWidth - 12,
			barHeight,
			10,
		);
		context.fill();
		context.globalAlpha = 1;
		text(monthNames[i], x + (i + 0.5) * columnWidth, base + 36, 22, {
			color: mutedColor,
			align: "center",
		});
	});
	const average = averageMonth(view);
	const chartRight = x + columnWidth * 12;
	if (average > 0) {
		const averageTop = base - (average / highest) * room;
		context.save();
		context.setLineDash([3, 7]);
		context.strokeStyle = css("--text-faint");
		context.lineWidth = 3;
		context.beginPath();
		context.moveTo(x + 6, averageTop);
		context.lineTo(chartRight, averageTop);
		context.stroke();
		context.restore();
		text(compact(highest), chartRight + 12, base - room + 16, 22, {
			color: mutedColor,
		});
		text(
			`avg ${compact(average)}`,
			chartRight + 12,
			Math.max(averageTop + 8, base - room + 48),
			22,
			{
				color: mutedColor,
			},
		);
	}
	line(left, monthsBottom, right, monthsBottom);

	// Records, and the vault as it is now
	drawTiles(
		[
			[
				(recap.bestDay?.words ?? 0).toLocaleString(),
				recap.bestDay
					? `Best day, ${formatDay(recap.bestDay.date, "short")}`
					: "Best day",
			],
			[
				formatDistance(lineLength(recap.totalChars, DEFAULT_FONT_SIZE)),
				"As a line of text",
			],
			[vaultTotals?.notes.toLocaleString() ?? "–", "Notes in the vault"],
			[vaultTotals?.words.toLocaleString() ?? "–", "Words in the vault"],
		],
		monthsBottom,
		HEIGHT - MARGIN,
	);
	context.restore();

	context.strokeStyle = lineColor;
	context.lineWidth = 2;
	context.beginPath();
	context.roundRect(left, MARGIN, INNER, HEIGHT - MARGIN * 2, 28);
	context.stroke();

	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) =>
				blob ? resolve(blob) : reject(new Error("No image data")),
			"image/png",
		);
	});
}
