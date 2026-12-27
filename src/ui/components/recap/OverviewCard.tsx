import React from "react";
import { formatDistance, lineLength } from "@/core/recapEstimates";
import { monthNames, weekdaysNames } from "../../texts";
import {
	Columns,
	DEFAULT_FONT_SIZE,
	TopNotes,
	YearHeatmap,
	days,
	formatDay,
	hourAxis,
	hourNames,
	words,
	type RecapCardProps,
	averageMonth,
} from "./parts";

const NOTES_IN_OVERVIEW = 5;
const weekdayInitials = weekdaysNames.map((name) => name[0]);

const Tile = ({ value, label }: { value: string; label: string }) => (
	<div className="ktr-recap__tile is-number">
		<div className="ktr-recap__value">{value}</div>
		<div className="ktr-recap__label">{label}</div>
	</div>
);

/** The whole year on one grid. It is wider than the other cards. */
export const OverviewCard = ({
	view,
	heatmapConfig,
	noteExists,
	onOpenNote,
	vaultName,
	vaultTotals,
	hiddenNotes,
	onHideNote,
}: RecapCardProps) => {
	const { recap } = view;
	const shown = recap.topFiles.filter(
		({ filePath }) => !hiddenNotes.includes(filePath),
	);
	return (
		<div className="ktr-recap__bento">
			<div className="ktr-recap__tile ktr-recap__hero">
				<h2>Keep the Rhythm {recap.year} Recap</h2>
				<div className="ktr-recap__aside">
					{vaultName}, {words(recap.totalWords)}
				</div>
			</div>

			<div className="ktr-recap__main">
				<div className="ktr-recap__tile is-by-day">
					<YearHeatmap recap={recap} heatmapConfig={heatmapConfig} />
				</div>

				<div className="ktr-recap__tile is-by-month">
					<Columns
						title="By month"
						values={recap.months}
						average={averageMonth(view)}
						names={monthNames}
						className="is-months"
					/>
				</div>
				<div className="ktr-recap__tile is-by-weekday">
					<Columns
						title="By weekday"
						values={recap.weekdays}
						names={weekdaysNames}
						axis={weekdayInitials}
					/>
				</div>
				<div className="ktr-recap__tile is-by-hour">
					<Columns
						title="By hour"
						values={recap.hours}
						names={hourNames}
						axis={hourAxis}
						className="is-hours"
					/>
				</div>
			</div>
			<div className="ktr-recap__side">
				<Tile value={days(recap.activeDays)} label="Written" />
				<Tile value={days(recap.goalDays)} label="Goal met" />
				<Tile
					value={days(recap.longestStreak)}
					label="Longest streak"
				/>
				<Tile value={words(recap.averageWords)} label="Average day" />
				{recap.bestDay && (
					<Tile
						value={words(recap.bestDay.words)}
						label={`Best, ${formatDay(recap.bestDay.date, "short")}`}
					/>
				)}
				<Tile
					value={formatDistance(
						lineLength(recap.totalChars, DEFAULT_FONT_SIZE),
					)}
					label="As a line of text"
				/>
				<Tile
					value={vaultTotals?.notes.toLocaleString() ?? "…"}
					label="Notes in the vault"
				/>
				<Tile
					value={vaultTotals?.words.toLocaleString() ?? "…"}
					label="Words in the vault"
				/>

				<div className="ktr-recap__tile is-top-notes">
					<div className="ktr-recap__label ktr-recap__chart-title">
						<span>Top notes</span>
						<span>Words</span>
					</div>
					<TopNotes
						files={shown.slice(0, NOTES_IN_OVERVIEW)}
						noteExists={noteExists}
						onOpenNote={onOpenNote}
						onHide={onHideNote}
					/>
				</div>
			</div>
		</div>
	);
};
