import React, {
	memo,
	useId,
	useMemo,
	useLayoutEffect,
	useRef,
	useState,
	type RefObject,
	type CSSProperties,
} from "react";
import type { DotShape } from "./looks";
import { setIcon } from "obsidian";
import type { RecapFile, RecapView, YearRecap } from "@/core/yearRecap";
import type { HeatmapConfig } from "@/defs/types";
import { getFileNameWithoutExtension } from "@/utils/utils";
import { Heatmap } from "../Heatmap";
import { Tooltip } from "../Tooltip";

/** What every card receives. */
export interface RecapCardProps {
	view: RecapView;
	heatmapConfig: HeatmapConfig;
	noteExists: (filePath: string) => boolean;
	onOpenNote: (filePath: string) => void;
	vaultName: string;
	/** Null while the vault is being counted. */
	vaultTotals: VaultTotals | null;
	/** Notes left off the overview, so that it can be shown to others. */
	hiddenNotes: string[];
	onHideNote: (filePath: string) => void;
	/** Shape of the dots on the card to share. */
	dotShape: DotShape;
	/** False while the card is covered or not reached yet. */
	isActive: boolean;
}

/** The vault as it is now, whatever year is shown. */
export interface VaultTotals {
	notes: number;
	words: number;
}

export type ExportTarget = "file" | "clipboard";

/** Copies an image, or saves it under a name without extension. */
export type ExportImage = (
	draw: (element: HTMLElement) => Promise<Blob>,
	name: string,
	target: ExportTarget,
) => Promise<void>;

export const formatHour = (hour: number) =>
	`${String(hour).padStart(2, "0")}:00`;

export const formatDay = (
	date: string,
	monthStyle: "long" | "short" = "long",
) => {
	const [year, month, day] = date.split("-").map(Number);
	return new Date(year, month - 1, day).toLocaleDateString(undefined, {
		month: monthStyle,
		day: "numeric",
	});
};

export const words = (count: number) =>
	`${count.toLocaleString()} ${count === 1 ? "word" : "words"}`;

export const hourNames = Array.from({ length: 24 }, (_, hour) =>
	formatHour(hour),
);
export const hourAxis = hourNames.map((name, hour) =>
	hour % 6 === 0 ? name : "",
);

export interface StatItem {
	label: string;
	value: string;
	note: string;
}

/** Key numbers in one row, split by hairlines. */
export const StatStrip = ({ items }: { items: StatItem[] }) => (
	<dl className="ktr-recap__strip">
		{items.map(({ label, value, note }) => (
			<div key={label}>
				<dt className="ktr-recap__label">{label}</dt>
				<dd className="ktr-recap__value">{value}</dd>
				<dd className="ktr-recap__detail">{note}</dd>
			</div>
		))}
	</dl>
);

/** Text size for lengths, in points, where the user cannot choose one. */
export const DEFAULT_FONT_SIZE = 12;

export const peakIndex = (values: number[]) =>
	values.indexOf(Math.max(...values));

// Written out, because the shared names are short ones for chart axes.
export const longMonth = (index: number) =>
	new Date(2024, index, 1).toLocaleDateString("en", { month: "long" });
/** Monday first; January 1, 2024 was a Monday. */
export const longWeekday = (index: number) =>
	new Date(2024, 0, 1 + index).toLocaleDateString("en", { weekday: "long" });

export const days = (count: number) =>
	`${count.toLocaleString()} ${count === 1 ? "day" : "days"}`;

const mean = (values: number[]) =>
	values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1);

/** Average of the months from the first with words until now, or until the
 * end of a past year. */
export const averageMonth = ({ recap, isCurrentYear }: RecapView) => {
	const first = recap.months.findIndex((value) => value > 0);
	const end = isCurrentYear ? new Date().getMonth() + 1 : 12;
	return mean(recap.months.slice(Math.max(first, 0), end));
};

/** Short enough for the side of a chart, such as 16K. */
export const compact = (value: number) =>
	value.toLocaleString("en", {
		notation: "compact",
		maximumSignificantDigits: value < 1000 ? 3 : 2,
	});

/** Columns for one series. A scale on the right shows the highest value and
 * the average; every value is in its tooltip and in the text description. */
export const Columns = ({
	title,
	values,
	names,
	axis = names,
	className = "",
	average = mean(values),
}: {
	title: string;
	values: number[];
	/** Full name of each column, for tooltips. */
	names: string[];
	/** Label under each column; empty strings are skipped. */
	axis?: string[];
	className?: string;
	/** Average over the columns that count, for the dotted line. */
	average?: number;
}) => {
	const descriptionId = useId();
	const highest = Math.max(...values, 0);
	const peak = highest > 0 ? values.indexOf(highest) : -1;
	return (
		<div className="ktr-recap__chart">
			{/* Not aria-label: Obsidian shows those as tooltips on hover. */}
			<span id={descriptionId} className="ktr-recap__hidden">
				{`${title}. ${names
					.map((name, i) => `${name}: ${words(values[i])}`)
					.join(", ")}. Average: ${words(Math.round(average))}`}
			</span>
			<div
				className={`ktr-recap__columns ${className}`}
				role="img"
				aria-labelledby={descriptionId}
			>
				{values.map((value, i) => (
					<Tooltip
						key={names[i]}
						content={
							<>
								<strong>{names[i]}</strong>
								<div>{words(value)}</div>
							</>
						}
					>
						<div className="ktr-recap__column">
							<div className="ktr-recap__track">
								{value > 0 && (
									<div
										className={
											"ktr-recap__bar" +
											(i === peak ? " is-peak" : "")
										}
										style={
											{
												"--value": value / highest,
											} as CSSProperties
										}
									/>
								)}
							</div>
							<div className="ktr-recap__axis">{axis[i]}</div>
						</div>
					</Tooltip>
				))}
				{highest > 0 && (
					<div
						className="ktr-recap__scale"
						style={
							{ "--value": average / highest } as CSSProperties
						}
					>
						<div className="is-highest" />
						<span className="is-highest">{compact(highest)}</span>
						{average > 0 && (
							<>
								<div className="is-average" />
								<span className="is-average">
									avg {compact(average)}
								</span>
							</>
						)}
					</div>
				)}
			</div>
		</div>
	);
};

// Stable, so cells are not rendered again. Without a handler, a click
// would create a daily note.
const ignoreClick = () => undefined;

/** Below this width, in pixels, the dots of 53 weeks in a row get too small
 * to see or touch, as on a phone. */
const NARROW_HEATMAP = 360;

/** Whether an element is narrower than `limit`, also after resizing. */
const useIsNarrow = (ref: RefObject<HTMLElement>, limit: number) => {
	const [isNarrow, setIsNarrow] = useState(false);
	useLayoutEffect(() => {
		const element = ref.current;
		// From the window it is in, or a separate one would not report.
		const win = element?.ownerDocument.defaultView;
		if (!element || !win) return;
		const measure = () => {
			const width = element.offsetWidth;
			if (width > 0) setIsNarrow(width < limit);
		};
		measure();
		const observer = new win.ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [ref, limit]);
	return isNarrow;
};

/** Every day of the year, as wide as its container. */
export const YearHeatmap = memo(function YearHeatmap({
	recap,
	heatmapConfig,
}: {
	recap: YearRecap;
	heatmapConfig: HeatmapConfig;
}) {
	const ref = useRef<HTMLDivElement>(null);
	const isNarrow = useIsNarrow(ref, NARROW_HEATMAP);
	const yearConfig = useMemo<HeatmapConfig>(
		() => ({
			...heatmapConfig,
			numberOfWeeks: 53,
			// With a time, the date is read in local time instead of UTC.
			startDate: `${recap.year}-01-01T00:00`,
			hideMonthLabels: false,
			hideWeekdayLabels: false,
			alignLeft: false,
		}),
		[heatmapConfig, recap.year],
	);
	return (
		<div className="ktr-recap__heatmap" ref={ref}>
			<Heatmap
				heatmapConfig={yearConfig}
				data={recap.days}
				vertical={isNarrow}
				onCellClick={ignoreClick}
			/>
		</div>
	);
});

export const TopNotes = ({
	files,
	noteExists,
	onOpenNote,
	onHide,
}: {
	files: RecapFile[];
	/** Adds a button to each note that takes it off the list. */
	onHide?: (filePath: string) => void;
} & Pick<RecapCardProps, "noteExists" | "onOpenNote">) => (
	<div className="ktr-recap__notes">
		<ol>
			{files.map((file, i) => {
				const exists = noteExists(file.filePath);
				const folder = file.filePath.split("/").slice(0, -1).join("/");
				return (
					<li key={file.filePath}>
						<button
							className="ktr-recap__note"
							disabled={!exists}
							title={
								exists
									? file.filePath
									: `${file.filePath} (deleted)`
							}
							onClick={() => onOpenNote(file.filePath)}
						>
							<span className="ktr-recap__rank">{i + 1}</span>
							<span className="ktr-recap__name">
								{getFileNameWithoutExtension(file.filePath)}
								{folder && <small>{folder}</small>}
							</span>
							<span className="ktr-recap__days">
								{days(file.days)}
							</span>
							<span className="ktr-recap__words">
								{file.words.toLocaleString()}
								<span>
									{" "}
									{file.words === 1 ? "word" : "words"}
								</span>
							</span>
						</button>
						{onHide && (
							<button
								className="clickable-icon ktr-recap__hide"
								aria-label="Hide this note"
								ref={(element) => {
									if (element) setIcon(element, "eye-off");
								}}
								onClick={() => onHide(file.filePath)}
							/>
						)}
					</li>
				);
			})}
		</ol>
	</div>
);
