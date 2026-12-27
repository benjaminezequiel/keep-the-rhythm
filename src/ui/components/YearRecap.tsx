import React, {
	memo,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import * as RadixTooltip from "@radix-ui/react-tooltip";
import { setIcon } from "obsidian";
import type { RecapView } from "@/core/yearRecap";
import { RECAP_CARDS, type RecapCard } from "./recap/cards";
import {
	DOT_SHAPES,
	KEY_COLORS,
	defaultShape,
	withKeyColor,
	type KeyColor,
} from "./recap/looks";
import type {
	ExportImage,
	ExportTarget,
	RecapCardProps,
	VaultTotals,
} from "./recap/parts";
import { drawRecapImage } from "./recap/recapImage";
import { drawShareImage } from "./recap/shareImage";

interface YearRecapProps extends Omit<
	RecapCardProps,
	| "view"
	| "isActive"
	| "vaultTotals"
	| "hiddenNotes"
	| "onHideNote"
	| "dotShape"
> {
	initial: RecapView;
	loadYear: (year: number) => Promise<RecapView>;
	/** Can be slow: a large vault is read in full the first time. */
	loadVaultTotals: () => Promise<VaultTotals>;
	onExport: ExportImage;
}

/** Cards further back in the pile are not visible. */
const VISIBLE_PILE = 3;
const SCROLL_STEP = 80;

const IconButton = ({
	icon,
	label,
	disabled,
	onClick,
}: {
	icon: string;
	label: string;
	disabled: boolean;
	onClick: () => void;
}) => (
	<button
		className="clickable-icon"
		aria-label={label}
		disabled={disabled}
		ref={(element) => {
			if (element) setIcon(element, icon);
		}}
		onClick={onClick}
	/>
);

/** One of the colors or shapes to choose from. */
const LookButton = ({
	label,
	isChosen,
	onClick,
	children,
}: {
	label: string;
	isChosen: boolean;
	onClick: () => void;
	children: React.ReactNode;
}) => (
	<button
		aria-label={label}
		aria-pressed={isChosen}
		data-tooltip-position="left"
		onClick={onClick}
	>
		{children}
	</button>
);

// Moving through the pile only renders the two cards that change state.
const CardContent = memo(function CardContent({
	card,
	...props
}: RecapCardProps & { card: RecapCard }) {
	const Card = card.component;
	return <Card {...props} />;
});

/** One sheet of the pile. `depth` is how many cards lie on top of it;
 * negative for cards that are still to come. */
const Sheet = ({
	depth,
	id,
	children,
}: {
	depth: number;
	id: string;
	children: React.ReactNode;
}) => {
	const ref = useRef<HTMLElement>(null);
	const isActive = depth === 0;
	useEffect(() => {
		// Keeps focus and screen readers on the top card. React 18 does not
		// know this attribute.
		ref.current?.toggleAttribute("inert", !isActive);
	}, [isActive]);
	return (
		<section
			ref={ref}
			className={
				"ktr-recap__sheet" +
				(isActive ? " is-active" : "") +
				(depth < 0 ? " is-ahead" : "") +
				(depth > VISIBLE_PILE ? " is-buried" : "")
			}
			style={
				{
					"--depth": Math.min(Math.max(depth, 0), VISIBLE_PILE),
				} as React.CSSProperties
			}
			data-card={id}
		>
			<div className="ktr-recap__body">{children}</div>
		</section>
	);
};

/** The recap's frame: a pile of cards with the year, the progress and
 * the navigation on top. */
export const YearRecapView = ({
	initial,
	loadYear,
	loadVaultTotals,
	onExport,
	...cardProps
}: YearRecapProps) => {
	const [view, setView] = useState(initial);
	const [cardId, setCardId] = useState(RECAP_CARDS[0].id);
	const [vaultTotals, setVaultTotals] = useState<VaultTotals | null>(null);
	const [hasOpened, setHasOpened] = useState(false);
	const rootRef = useRef<HTMLDivElement>(null);
	const [isExporting, setIsExporting] = useState(false);
	// Only for as long as the recap is open.
	const [hiddenNotes, setHiddenNotes] = useState<string[]>([]);
	const hideNote = useCallback(
		(filePath: string) =>
			setHiddenNotes((current) => [...current, filePath]),
		[],
	);
	const requestId = useRef(0);
	const { recap, firstYear, isCurrentYear } = view;
	const ownConfig = cardProps.heatmapConfig;
	// Without a key color, the user's own colors.
	const [keyColor, setKeyColor] = useState<KeyColor | null>(null);
	const heatmapConfig = useMemo(
		() => withKeyColor(ownConfig, keyColor),
		[ownConfig, keyColor],
	);
	const [dotShape, setDotShape] = useState(() => defaultShape(ownConfig));

	const isEmpty = recap.activeDays === 0;
	const cards = isEmpty
		? []
		: RECAP_CARDS.filter((card) => card.isAvailable?.(recap) ?? true);
	// Another year may not have the card that was open.
	const index = Math.max(
		cards.findIndex((card) => card.id === cardId),
		0,
	);

	const goTo = (next: number) => {
		if (cards[next]) setCardId(cards[next].id);
	};

	const onKey = (event: KeyboardEvent) => {
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		const target = event.target as HTMLInputElement | null;
		const tag = target?.tagName;
		// Someone is typing on the card to share.
		if (tag === "INPUT" && target?.type === "text") return;
		const { key, shiftKey } = event;
		const letter = key.toLowerCase();
		// The text size slider needs the arrows, Home and End.
		if (tag === "INPUT" && !/^[1-9ad ]$/i.test(key)) return;
		const scroll = (distance: number) =>
			rootRef.current
				?.querySelector(".is-active .ktr-recap__body")
				?.scrollBy({ top: distance });

		if (key === " ") {
			// On a focused button, Space presses it.
			if (tag === "BUTTON") return;
			goTo(index + (shiftKey ? -1 : 1));
		} else if (shiftKey) return;
		else if (key === "ArrowRight" || letter === "d") goTo(index + 1);
		else if (key === "ArrowLeft" || letter === "a") goTo(index - 1);
		else if (key === "Home") goTo(0);
		else if (key === "End") goTo(cards.length - 1);
		else if (key === "ArrowDown") scroll(SCROLL_STEP);
		else if (key === "ArrowUp") scroll(-SCROLL_STEP);
		else if (/^[1-9]$/.test(key)) goTo(Number(key) - 1);
		else return;
		event.preventDefault();
	};
	const onKeyRef = useRef(onKey);
	onKeyRef.current = onKey;

	useEffect(
		() => () => {
			requestId.current = -1;
		},
		[],
	);

	useEffect(() => {
		// The first card arrives like the others: the browser has to see it
		// waiting before it can move.
		rootRef.current?.getBoundingClientRect();
		setHasOpened(true);
	}, []);

	useEffect(() => {
		let isOpen = true;
		loadVaultTotals()
			.then((totals) => {
				if (isOpen) setVaultTotals(totals);
			})
			.catch((error) =>
				console.error("Could not count the vault", error),
			);
		return () => {
			isOpen = false;
		};
	}, [loadVaultTotals]);

	useEffect(() => {
		// The dialog can be in another window, with its own document.
		const doc = rootRef.current?.ownerDocument;
		if (!doc) return;
		const listener = (event: KeyboardEvent) => onKeyRef.current(event);
		doc.addEventListener("keydown", listener);
		return () => doc.removeEventListener("keydown", listener);
	}, []);

	const showYear = async (year: number) => {
		const id = ++requestId.current;
		const next = await loadYear(year);
		// Ignore a slow answer once another year was chosen or on close.
		if (id === requestId.current) setView(next);
	};

	const active = cards[index]?.id;
	const canExport = active === "overview" || active === "share";
	const runExport = async (target: ExportTarget) => {
		setIsExporting(true);
		if (active === "share") {
			await onExport(
				(element) => drawShareImage(element, recap, dotShape),
				`Writing card ${recap.year}`,
				target,
			);
		} else {
			await onExport(
				(element) =>
					drawRecapImage(
						element,
						view,
						heatmapConfig,
						cardProps.vaultName,
						vaultTotals,
					),
				`Writing recap ${recap.year}`,
				target,
			);
		}
		setIsExporting(false);
	};

	const colors = heatmapConfig.colors;
	// The plugin sets its colors on the workspace, and dialogs are outside it.
	const colorVariables: Record<string, string> = {};
	if (colors) {
		for (const level of [0, 1, 2, 3, 4] as const) {
			colorVariables[`--light-${level}`] = colors.light[level];
			colorVariables[`--dark-${level}`] = colors.dark[level];
		}
	}

	return (
		<RadixTooltip.Provider delayDuration={0} disableHoverableContent>
			<div
				ref={rootRef}
				className={
					"ktr-recap" + (active === "share" ? " is-sharing" : "")
				}
				data-active={active}
				style={colorVariables}
			>
				{isEmpty ? (
					<Sheet depth={0} id="empty">
						<p className="ktr-recap__empty">
							No writing recorded in {recap.year}.
						</p>
					</Sheet>
				) : (
					cards.map((card, i) => (
						<Sheet
							key={card.id}
							depth={hasOpened ? index - i : -1}
							id={card.id}
						>
							<CardContent
								{...cardProps}
								heatmapConfig={heatmapConfig}
								dotShape={dotShape}
								card={card}
								view={view}
								vaultTotals={vaultTotals}
								hiddenNotes={hiddenNotes}
								onHideNote={hideNote}
								isActive={i === index}
							/>
						</Sheet>
					))
				)}

				<div className="ktr-recap__header">
					<div className="ktr-recap__year">
						<IconButton
							icon="chevron-left"
							label="Previous year"
							disabled={recap.year <= firstYear}
							onClick={() => void showYear(recap.year - 1)}
						/>
						<span aria-live="polite">{recap.year}</span>
						<IconButton
							icon="chevron-right"
							label="Next year"
							disabled={isCurrentYear}
							onClick={() => void showYear(recap.year + 1)}
						/>
					</div>
					<div className="ktr-recap__progress">
						{cards.map(({ id, title }, i) => (
							<button
								key={id}
								className={i <= index ? "is-done" : ""}
								aria-label={title}
								aria-current={i === index ? "step" : undefined}
								onClick={() => goTo(i)}
							/>
						))}
					</div>
					{!isEmpty && (
						<div className="ktr-recap__counter">
							{index + 1} / {cards.length}
						</div>
					)}
				</div>

				{!isEmpty && (
					<div className="ktr-recap__nav">
						<button
							disabled={index === 0}
							onClick={() => goTo(index - 1)}
						>
							<kbd aria-hidden="true">←</kbd> Back
						</button>
						{/* For screen readers; the cards speak for themselves. */}
						<span className="ktr-recap__hidden" aria-live="polite">
							{cards[index].title}
						</span>
						{canExport && (
							<div className="ktr-recap__exports">
								<button
									disabled={isExporting}
									onClick={() => void runExport("clipboard")}
								>
									Copy image
								</button>
								<button
									disabled={isExporting}
									onClick={() => void runExport("file")}
								>
									Save image
								</button>
								{active === "overview" &&
									hiddenNotes.length > 0 && (
										<button
											onClick={() => setHiddenNotes([])}
										>
											Reset
										</button>
									)}
							</div>
						)}
						{index < cards.length - 1 ? (
							<button
								className="is-primary"
								onClick={() => goTo(index + 1)}
							>
								Next <kbd aria-hidden="true">→</kbd>
							</button>
						) : (
							<button onClick={() => goTo(0)}>Start over</button>
						)}
					</div>
				)}
				{!isEmpty && (
					<div className="ktr-recap__looks">
						<div role="group" aria-labelledby="ktr-recap-colors">
							<span
								id="ktr-recap-colors"
								className="ktr-recap__hidden"
							>
								Color
							</span>
							{[null, ...KEY_COLORS].map((color) => (
								<LookButton
									key={color?.name ?? "own"}
									label={color?.name ?? "Your color"}
									isChosen={color === keyColor}
									onClick={() => setKeyColor(color)}
								>
									<span
										className="ktr-recap__swatch"
										style={
											{
												"--swatch-light":
													color?.light ??
													ownConfig.colors?.light[4],
												"--swatch-dark":
													color?.dark ??
													ownConfig.colors?.dark[4],
											} as React.CSSProperties
										}
									/>
								</LookButton>
							))}
						</div>
						{active === "share" && (
							<div
								role="group"
								aria-labelledby="ktr-recap-shapes"
							>
								<span
									id="ktr-recap-shapes"
									className="ktr-recap__hidden"
								>
									Dots
								</span>
								{DOT_SHAPES.map(({ id, name, path }) => (
									<LookButton
										key={id}
										label={name}
										isChosen={id === dotShape}
										onClick={() => setDotShape(id)}
									>
										<svg
											viewBox="-1 -1 2 2"
											aria-hidden="true"
										>
											<path d={path} />
										</svg>
									</LookButton>
								))}
							</div>
						)}
					</div>
				)}
			</div>
		</RadixTooltip.Provider>
	);
};
