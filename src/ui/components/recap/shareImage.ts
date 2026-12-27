import { getRecapDays, type YearRecap } from "@/core/yearRecap";
import { drawValueDots } from "./drawing";
import type { DotShape } from "./looks";

/** Width of the image; its height follows from the card's shape. */
const SHARE_WIDTH = 1080;

/** Rows and columns of dots, with room for every day of a year. A field that
 * is higher than wide, as on a phone, has more rows. The styles set the same
 * shapes. */
export const getShareGrid = (width: number, height: number) => {
	const [columns, rows] = height > width ? [17, 22] : [23, 16];
	return { columns, rows, pitch: width / columns, dots: columns * rows };
};

/** Draws the card to share as it is on screen. Positions, sizes and colors
 * are read from the card, so its look is only set in the styles. */
export function drawShareImage(
	element: HTMLElement,
	recap: YearRecap,
	shape: DotShape,
): Promise<Blob> {
	const card = element.querySelector<HTMLElement>('[data-card="share"]');
	const field = card?.querySelector(".ktr-recap__share-field");
	const win = element.ownerDocument.defaultView;
	const canvas = createEl("canvas");
	const context = canvas.getContext("2d");
	if (!card || !field || !win || !context) {
		return Promise.reject(new Error("No card"));
	}
	const cardBox = card.getBoundingClientRect();
	const cardStyle = win.getComputedStyle(card);
	const scale = SHARE_WIDTH / cardBox.width;
	canvas.width = SHARE_WIDTH;
	canvas.height = Math.round(cardBox.height * scale);

	/** Where something is on the image. */
	const boxOf = (part: Element) => {
		const box = part.getBoundingClientRect();
		return {
			left: (box.left - cardBox.left) * scale,
			right: (box.right - cardBox.left) * scale,
			top: (box.top - cardBox.top) * scale,
			middle: ((box.top + box.bottom) / 2 - cardBox.top) * scale,
			width: box.width * scale,
			height: box.height * scale,
		};
	};

	// The sheet, rounded and outlined, with clear corners.
	const outline = Math.max(scale, 2);
	context.beginPath();
	context.roundRect(
		outline / 2,
		outline / 2,
		canvas.width - outline,
		canvas.height - outline,
		Math.max(
			parseFloat(cardStyle.borderTopLeftRadius) * scale - outline / 2,
			0,
		),
	);
	context.fillStyle = cardStyle.backgroundColor;
	context.fill();
	context.strokeStyle = cardStyle.borderTopColor;
	context.lineWidth = outline;
	context.stroke();

	const fieldBox = boxOf(field);
	drawValueDots(
		context,
		win.getComputedStyle(field).color,
		getRecapDays(recap).map(({ value }) => value),
		{
			left: fieldBox.left,
			top: fieldBox.top,
			...getShareGrid(fieldBox.width, fieldBox.height),
			shape,
		},
	);

	context.textBaseline = "middle";
	card.querySelectorAll<HTMLElement>("[data-share-text]").forEach((part) => {
		const content = (
			"value" in part ? String(part.value) : (part.textContent ?? "")
		).trim();
		if (!content) return;
		const style = win.getComputedStyle(part);
		const box = boxOf(part);
		const isRight = style.textAlign === "right";
		context.font = `${style.fontWeight} ${parseFloat(style.fontSize) * scale}px ${style.fontFamily}`;
		context.letterSpacing = `${(parseFloat(style.letterSpacing) || 0) * scale}px`;
		context.fillStyle = style.color;
		context.textAlign = isRight ? "right" : "left";
		// Cut off where the card does; text is measured a little differently.
		let shown = content;
		while (
			shown.length > 1 &&
			context.measureText(shown).width > box.width * 1.05
		) {
			shown = `${shown.replace(/…$/, "").slice(0, -1)}…`;
		}
		context.fillText(shown, isRight ? box.right : box.left, box.middle);
	});

	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) =>
				blob ? resolve(blob) : reject(new Error("No image data")),
			"image/png",
		);
	});
}
