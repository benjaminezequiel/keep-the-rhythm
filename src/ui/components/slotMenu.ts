import { TargetCount } from "@/defs/types";

/** Whether a slot offers the total/average calculation choice. */
export function slotShowsCalcType(option: TargetCount): boolean {
	return (
		option !== TargetCount.CURRENT_FILE &&
		option !== TargetCount.CURRENT_DAY &&
		option !== TargetCount.LAST_DAY &&
		option !== TargetCount.WHOLE_VAULT &&
		option !== TargetCount.CURRENT_STREAK
	);
}

/** Subset of DOMRect the floating slot menu needs from its trigger button. */
export interface SlotMenuAnchor {
	top: number;
	right: number;
	bottom: number;
	left: number;
}

export interface SlotMenuSize {
	width: number;
	height: number;
}

export interface SlotMenuViewport {
	width: number;
	height: number;
}

export interface SlotMenuPosition {
	top: number;
	left: number;
	placement: "below" | "above";
}

export const SLOT_MENU_GAP = 8;
export const SLOT_MENU_VIEWPORT_MARGIN = 8;

const clamp = (value: number, min: number, max: number): number =>
	Math.min(Math.max(value, min), max);

/**
 * Position a `position: fixed` menu anchored to its trigger button.
 *
 * Right-aligned to the button (the button sits at the slot's right edge),
 * placed below it, flipping above when there is not enough room below.
 * The result is always clamped inside the viewport so the menu can never
 * overflow the window, even when it fits neither above nor below.
 */
export function getSlotMenuPosition(
	anchor: SlotMenuAnchor,
	menu: SlotMenuSize,
	viewport: SlotMenuViewport,
): SlotMenuPosition {
	const gap = SLOT_MENU_GAP;
	const margin = SLOT_MENU_VIEWPORT_MARGIN;

	const left = clamp(
		anchor.right - menu.width,
		margin,
		Math.max(margin, viewport.width - menu.width - margin),
	);

	const belowTop = anchor.bottom + gap;
	if (belowTop + menu.height <= viewport.height - margin) {
		return { top: belowTop, left, placement: "below" };
	}

	const aboveTop = anchor.top - menu.height - gap;
	if (aboveTop >= margin) {
		return { top: aboveTop, left, placement: "above" };
	}

	return {
		top: clamp(
			belowTop,
			margin,
			Math.max(margin, viewport.height - menu.height - margin),
		),
		left,
		placement: "below",
	};
}
