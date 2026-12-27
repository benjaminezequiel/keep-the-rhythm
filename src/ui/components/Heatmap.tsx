import React, { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import * as RadixTooltip from "@radix-ui/react-tooltip";
import jsep from "jsep";
import { weekdaysNames, monthNames } from "../texts";
import { getDateForCell, getDayIndex, sumTimeEntries } from "@/utils/utils";
import { formatDate, parseCalendarDate } from "@/utils/dateUtils";
import { DailyActivity } from "@/db/types";
import { Unit, HeatmapColorModes, HeatmapConfig } from "@/defs/types";
import { HeatmapCell } from "./HeatmapCell";
import { Tooltip } from "./Tooltip";
import { compileEvaluator } from "@/core/codeBlockQuery";
import { getDB } from "@/db/db";
import { state } from "@/core/pluginState";
import { setIcon } from "obsidian";

interface HeatmapProps {
	heatmapConfig: HeatmapConfig;
	preferredUnit?: Unit;
	query?: jsep.Expression;
	isCodeBlock?: boolean;
	/** When set, cell clicks report the date instead of opening the note. */
	onCellClick?: (date: string) => void;
	/** Values per date, when the caller already has them. Skips the query,
	 * so the heatmap is complete on its first render. */
	data?: Record<string, number>;
	/** Draws weeks as rows, from top to bottom, for narrow places. */
	vertical?: boolean;
}

/** Fetches and aggregates the activities for the visible cell range. */
export async function fetchHeatmapActivities(
	query: jsep.Expression | undefined,
	minDateStr: string | undefined,
	maxDateStr: string | undefined,
	unit: Unit,
): Promise<Record<string, number>> {
	let results: DailyActivity[] | null;
	let filterFn: ((entry: DailyActivity) => boolean) | null = null;
	if (query) {
		try {
			filterFn = compileEvaluator(query);
		} catch (e) {
			console.error("Error compiling query:", e);
		}
	}

	if (
		query?.type == "BinaryExpression" &&
		query?.operator === "starts_with"
	) {
		const rightValue = query.right;
		const rawValue =
			typeof rightValue === "object" &&
			rightValue !== null &&
			"value" in rightValue
				? rightValue.value
				: undefined;
		let value = typeof rawValue === "string" ? rawValue : undefined;
		if (value !== undefined && minDateStr && maxDateStr) {
			value = value.startsWith("/") ? value.substring(1) : value;
			// The [filePath+date] index stores date as a string, and a
			// compound between() cannot constrain the date on the upper
			// bound (any "prefix/..." < "prefix\uffff"), so range-filter
			// the string dates after the prefix scan (2.3).
			results = await getDB()
				.dailyActivity.where("filePath")
				.between(value, value + "\uffff", true, true)
				.filter(
					(entry) =>
						entry.date >= minDateStr && entry.date <= maxDateStr,
				)
				.toArray();
		} else {
			results = [];
		}
	} else if (query && filterFn) {
		// Cells cover one contiguous date range: a single between
		// instead of anyOf() over ~364 dates (2.3).
		results = await getDB()
			.dailyActivity.where("date")
			.between(minDateStr, maxDateStr, true, true)
			.filter((entry) => {
				return filterFn(entry);
			})
			.toArray();
	} else {
		results = await getDB()
			.dailyActivity.where("date")
			.between(minDateStr, maxDateStr, true, true)
			.toArray();
	}

	const dateMap: Record<string, number> = {};

	for (const entry of results) {
		const entryValue = sumTimeEntries(entry, unit, true);
		const valueUntilNow = dateMap[entry.date] || 0;
		dateMap[entry.date] = valueUntilNow + entryValue;
	}

	return dateMap;
}

export const Heatmap = ({
	heatmapConfig,
	preferredUnit = Unit.WORD,
	query,
	isCodeBlock,
	onCellClick,
	data,
	vertical = false,
}: HeatmapProps) => {
	const [unit, setUnit] = useState<Unit>(preferredUnit);
	const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
	const [hoveredWeekday, setHoveredWeekday] = useState<number | null>(null);

	useEffect(() => {
		setUnit(preferredUnit);
	}, [preferredUnit]);

	const weeksToShow = heatmapConfig.numberOfWeeks || 52;
	// Stable identity: a fresh `new Date` on every render made baseDate a
	// useLiveQuery dependency that changed constantly (2.3).
	const baseDateKey = heatmapConfig.startDate;
	const baseDate = useMemo(
		() => parseCalendarDate(baseDateKey),
		[baseDateKey],
	);

	// Without a startDate the cells anchor to today, so today's date must
	// be a dependency: otherwise the memo freezes at the first render and
	// the heatmap never rolls over at midnight (2.3 review).
	const todayKey = formatDate(new Date());
	// First day of the week in Monday indexing (Mon=0 … Sun=6), from the
	// startOfTheWeek setting. With a START_DATE, day 0 is the base date
	// itself, so the label row rotates to its weekday instead.
	const weekStartMondayIndex =
		state.plugin.data.settings?.startOfTheWeek === "SUNDAY" ? 6 : 0;
	const labelOffset = baseDate
		? getDayIndex(baseDate.getDay())
		: weekStartMondayIndex;
	// All cell dates computed once per (weeks, baseDate, today) instead of per render.
	const cells = useMemo(() => {
		const list: { week: number; day: number; dateStr: string }[] = [];
		for (let week = 0; week < weeksToShow; week++) {
			for (let day = 0; day < 7; day++) {
				list.push({
					week,
					day,
					dateStr: formatDate(
						getDateForCell(
							week,
							day,
							weeksToShow,
							baseDate,
							weekStartMondayIndex,
						),
					),
				});
			}
		}
		return list;
	}, [weeksToShow, baseDate, todayKey, weekStartMondayIndex]);
	const minDateStr = cells[0]?.dateStr;
	const maxDateStr = cells[cells.length - 1]?.dateStr;

	const queriedData = useLiveQuery(
		() =>
			data
				? undefined
				: fetchHeatmapActivities(query, minDateStr, maxDateStr, unit),
		[
			unit,
			weeksToShow,
			baseDate,
			query,
			minDateStr,
			maxDateStr,
			todayKey,
			data,
		],
	);
	const heatmapData = data ?? queriedData;

	// Must stay above the loading early return below: hooks after a
	// conditional return change the hook count between renders and
	// crash React (#310) as soon as the query resolves.
	const monthLabels = useMemo(() => {
		const labels: { month: string; week: number }[] = [];
		let lastMonth = -1;

		for (let week = 0; week < weeksToShow; week++) {
			const date = getDateForCell(
				week,
				0,
				weeksToShow,
				baseDate,
				weekStartMondayIndex,
			);

			const month = date.getMonth();
			const dayOfMonth = date.getDate();

			if (month !== lastMonth && dayOfMonth <= 7) {
				labels.push({
					month: monthNames[month],
					week: week,
				});
				lastMonth = month;
			}
		}
		return labels;
	}, [weeksToShow, baseDate, todayKey]);

	if (!heatmapData) {
		return <div className="heatmap-loading">Loading heatmap...</div>; // Replace with spinner or skeleton
	}

	const getMonthForWeek = (weekIndex: number) => {
		let monthIndex = 0;
		for (let index = 0; index < monthLabels.length; index++) {
			if (monthLabels[index].week <= weekIndex) monthIndex = index;
		}
		return monthIndex;
	};

	const renderCell = (c: (typeof cells)[number]) => {
		const count = heatmapData[c.dateStr] ?? 0;
		return (
			<HeatmapCell
				key={c.dateStr}
				count={count}
				unit={unit}
				dimmed={
					(hoveredMonth !== null &&
						getMonthForWeek(c.week) !== hoveredMonth) ||
					(hoveredWeekday !== null && c.day !== hoveredWeekday)
				}
				date={c.dateStr}
				onCellClick={onCellClick}
				squared={!heatmapConfig.roundCells}
				intensity={getCellIntensityLevel(count, heatmapConfig)}
				mode={heatmapConfig.intensityMode}
			/>
		);
	};

	const renderVertical = () => (
		<div className="heatmap-vertical">
			{!heatmapConfig.hideWeekdayLabels && (
				<div className="heatmap-vertical-row">
					<div className="month-label" />
					{weekdaysNames.map((_, day) => (
						<div key={day} className="week-day-label">
							{weekdaysNames[(labelOffset + day) % 7][0]}
						</div>
					))}
				</div>
			)}
			{Array.from({ length: weeksToShow }, (_, week) => (
				<div key={week} className="heatmap-vertical-row">
					<div className="month-label">
						{
							monthLabels.find((label) => label.week === week)
								?.month
						}
					</div>
					{cells.slice(week * 7, week * 7 + 7).map(renderCell)}
				</div>
			))}
		</div>
	);

	const wrapperClasses = `
		heatmap-wrapper 
		${heatmapConfig.hideWeekdayLabels ? "hide-weekday-labels" : ""}
		${heatmapConfig.hideMonthLabels ? "hide-month-labels" : ""}
		${heatmapConfig.alignLeft ? "align-left" : ""}
		${isCodeBlock ? "is-code-block-heatmap" : ""}
		${vertical ? "is-vertical" : ""}
	`;

	return (
		<RadixTooltip.Provider
			delayDuration={0}
			skipDelayDuration={1000}
			disableHoverableContent
		>
			{heatmapData && (
				<div className="heatmap-container">
					<Tooltip content="Change Unit">
						<button
							className="KTR-min-button heatmap-unit-toggle"
							ref={(element) =>
								element && setIcon(element, "case-sensitive")
							}
							onClick={() =>
								setUnit((previous) =>
									previous === Unit.WORD
										? Unit.CHAR
										: Unit.WORD,
								)
							}
						/>
					</Tooltip>
					<div className={wrapperClasses}>
						{vertical ? (
							renderVertical()
						) : (
							<>
								{!heatmapConfig.hideWeekdayLabels && (
									<div className="week-day-labels">
										{weekdaysNames.map((_, dayIndex) => (
											<div
												key={dayIndex}
												className="week-day-label"
												onMouseEnter={() =>
													setHoveredWeekday(dayIndex)
												}
												onMouseLeave={() =>
													setHoveredWeekday(null)
												}
											>
												{
													weekdaysNames[
														(labelOffset +
															dayIndex) %
															7
													]
												}
											</div>
										))}
									</div>
								)}
								<div className="heatmap-content">
									{!heatmapConfig.hideMonthLabels && (
										<div
											className="month-labels"
											style={{
												gridTemplateColumns: `repeat(${weeksToShow}, 10px)`,
											}}
										>
											{monthLabels.map(
												(
													{ month, week },
													monthIndex,
												) => (
													<div
														key={`${month}-${week}`}
														className="month-label"
														style={{
															gridColumn: week,
														}}
														onMouseEnter={() =>
															setHoveredMonth(
																monthIndex,
															)
														}
														onMouseLeave={() =>
															setHoveredMonth(
																null,
															)
														}
													>
														{month}
													</div>
												),
											)}
										</div>
									)}
									<div className="heatmap-new-grid">
										{Array(weeksToShow)
											.fill(null)
											.map((_, weekIndex) => (
												<div
													key={weekIndex}
													className="heatmap-column"
												>
													{cells
														.filter(
															(c) =>
																c.week ===
																weekIndex,
														)
														.map(renderCell)}
												</div>
											))}
									</div>
								</div>
							</>
						)}
					</div>
				</div>
			)}
		</RadixTooltip.Provider>
	);
};

export const getCellIntensityLevel = (
	count: number,
	heatmapConfig: HeatmapConfig,
): number => {
	if (
		!heatmapConfig ||
		!heatmapConfig.intensityStops ||
		!heatmapConfig.intensityMode
	) {
		return 0;
	}

	const { low, medium, high } = heatmapConfig.intensityStops;

	switch (heatmapConfig.intensityMode) {
		case HeatmapColorModes.GRADUAL:
		case HeatmapColorModes.LIQUID:
			if (count <= low) return 0;
			if (count >= high) return 100;

			return ((count - low) / (high - low)) * 100;

		case HeatmapColorModes.SOLID:
			return count >= low ? 4 : 0;

		case HeatmapColorModes.STOPS: {
			// Ensure thresholds are properly ordered
			const sortedThresholds = [low, medium, high].sort((a, b) => a - b);
			const [minThreshold, midThreshold, maxThreshold] = sortedThresholds;

			if (count <= 0) return 0;
			if (count < minThreshold) return 1;
			if (count < midThreshold) return 2;
			if (count < maxThreshold) return 3;
			return 4;
		}
		default:
			return 0;
	}
};
