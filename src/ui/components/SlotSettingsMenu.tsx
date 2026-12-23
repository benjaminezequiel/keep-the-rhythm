import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalculationType, TargetCount, Unit } from "@/defs/types";
import { getSlotMenuPosition, type SlotMenuPosition } from "./slotMenu";
import { getSlotLabel } from "../texts";

const targetCounts = Object.values(TargetCount);

const unitOptions: { value: Unit; label: string }[] = [
	{ value: Unit.WORD, label: "Words" },
	{ value: Unit.CHAR, label: "Characters" },
];

const calculationLabels: Record<CalculationType, string> = {
	[CalculationType.TOTAL]: "Total",
	[CalculationType.AVG]: "Daily average",
};

const calculationOptions: { value: CalculationType; label: string }[] =
	Object.values(CalculationType).map((calc) => ({
		value: calc,
		label: calculationLabels[calc],
	}));

// Binary choices (unit, calculation) render as a side-by-side segmented
// toggle; only the long Type list stays a vertical stack.
const SlotMenuToggleGroup = <T extends string>({
	title,
	options,
	selected,
	onSelect,
}: {
	title: string;
	options: readonly { value: T; label: string }[];
	selected: T;
	onSelect: (value: T) => void;
}) => (
	<>
		<div className="slot__menu-title">{title}</div>
		<div className="slot__menu-toggle" role="group" aria-label={title}>
			{options.map(({ value, label }) => (
				<button
					key={value}
					role="menuitemradio"
					aria-checked={selected === value}
					className={
						"slot__menu-toggle-option" +
						(selected === value ? " is-active" : "")
					}
					onClick={() => onSelect(value)}
				>
					{label}
				</button>
			))}
		</div>
	</>
);

const SlotMenuItem = ({
	checked,
	onClick,
	children,
}: {
	checked: boolean;
	onClick: () => void;
	children: React.ReactNode;
}) => (
	<button
		role="menuitemradio"
		aria-checked={checked}
		className={"slot__menu-item" + (checked ? " is-active" : "")}
		onClick={onClick}
	>
		{children}
	</button>
);

interface SlotSettingsMenuProps {
	index: number;
	optionType: TargetCount;
	unitType: Unit;
	calcMode: CalculationType;
	showCalcType: boolean;
	anchorRef: React.RefObject<HTMLButtonElement>;
	onOptionChange: (option: TargetCount) => void;
	onUnitChange: (unit: Unit) => void;
	onCalcChange: (calc: CalculationType) => void;
	onClose: () => void;
}

/**
 * The slot's settings menu, rendered in a portal on document.body so it
 * floats over the page instead of being clipped by the slot's
 * overflow:hidden. Only mounted while open, so its effects below run
 * exactly for the menu's lifetime.
 */
export const SlotSettingsMenu = ({
	index,
	optionType,
	unitType,
	calcMode,
	showCalcType,
	anchorRef,
	onOptionChange,
	onUnitChange,
	onCalcChange,
	onClose,
}: SlotSettingsMenuProps) => {
	const menuRef = useRef<HTMLDivElement>(null);
	const [menuPosition, setMenuPosition] = useState<SlotMenuPosition | null>(
		null,
	);

	// Anchor to the trigger before first paint, so the menu never
	// flashes at its unpositioned origin.
	useLayoutEffect(() => {
		const anchor = anchorRef.current;
		const menu = menuRef.current;
		if (!anchor || !menu) return;
		setMenuPosition(
			getSlotMenuPosition(
				anchor.getBoundingClientRect(),
				{ width: menu.offsetWidth, height: menu.offsetHeight },
				{ width: window.innerWidth, height: window.innerHeight },
			),
		);
	}, [anchorRef]);

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				onClose();
				anchorRef.current?.focus();
			}
		};
		// A fixed menu goes stale on scroll/resize, so dismiss it
		// rather than letting it drift away from its slot.
		const dismiss = () => onClose();
		document.addEventListener("keydown", onKeyDown);
		window.addEventListener("scroll", dismiss, true);
		window.addEventListener("resize", dismiss);
		return () => {
			document.removeEventListener("keydown", onKeyDown);
			window.removeEventListener("scroll", dismiss, true);
			window.removeEventListener("resize", dismiss);
		};
	}, [anchorRef, onClose]);

	return createPortal(
		<>
			<div className="slot__menu-backdrop" onClick={onClose} />
			<div
				ref={menuRef}
				id={`slot-menu-${index}`}
				className="slot__menu"
				role="menu"
				aria-label="Slot settings"
				style={
					menuPosition
						? {
								top: menuPosition.top,
								left: menuPosition.left,
								visibility: "visible" as const,
							}
						: { visibility: "hidden" as const }
				}
			>
				<div className="slot__menu-title">Type</div>
				{targetCounts.map((target) => (
					<SlotMenuItem
						key={target}
						checked={optionType === target}
						onClick={() => onOptionChange(target)}
					>
						{getSlotLabel(target)}
					</SlotMenuItem>
				))}
				<SlotMenuToggleGroup
					title="Unit"
					options={unitOptions}
					selected={unitType}
					onSelect={onUnitChange}
				/>
				{showCalcType && (
					<SlotMenuToggleGroup
						title="Calculation"
						options={calculationOptions}
						selected={calcMode}
						onSelect={onCalcChange}
					/>
				)}
			</div>
		</>,
		document.body,
	);
};
