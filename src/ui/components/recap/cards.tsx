import React, { useState, type ComponentType, type ReactNode } from "react";
import { defaultShape } from "./looks";
import {
	SPOKEN_WORDS_PER_MINUTE,
	WORDS_PER_NOVEL,
	WORDS_PER_PAGE,
	formatDistance,
	formatDuration,
	getLandmarksAround,
	lineLength,
} from "@/core/recapEstimates";
import type { YearRecap } from "@/core/yearRecap";
import { getFileNameWithoutExtension } from "@/utils/utils";
import { monthNames, weekdaysNames } from "../../texts";
import { OverviewCard } from "./OverviewCard";
import { ShareCard } from "./ShareCard";
import { WordField } from "./WordField";
import {
	Columns,
	DEFAULT_FONT_SIZE,
	StatStrip,
	TopNotes,
	YearHeatmap,
	days,
	formatDay,
	hourAxis,
	hourNames,
	longMonth,
	longWeekday,
	peakIndex,
	words,
	type RecapCardProps,
	averageMonth,
} from "./parts";

export interface RecapCard {
	id: string;
	/** Names the card in the navigation. */
	title: string;
	component: ComponentType<RecapCardProps>;
	/** Leaves the card out when the year has nothing to show on it. */
	isAvailable?: (recap: YearRecap) => boolean;
}

const Highlight = ({ children }: { children: ReactNode }) => (
	<strong className="ktr-recap__highlight">{children}</strong>
);

/** A heading and a short text, with the visual filling the rest. */
const CardLayout = ({
	heading,
	text,
	children,
}: {
	heading: ReactNode;
	text?: ReactNode;
	children: ReactNode;
}) => (
	<div className="ktr-recap__layout">
		<div className="ktr-recap__story">
			<h2>{heading}</h2>
			{text}
		</div>
		<div className="ktr-recap__visual">{children}</div>
	</div>
);

const IntroCard = ({ view, heatmapConfig, isActive }: RecapCardProps) => {
	const { recap } = view;
	return (
		<CardLayout
			heading={`Your ${recap.year} in words`}
			text={
				<>
					<div className="ktr-recap__total">
						{recap.totalWords.toLocaleString()} <span>words</span>
					</div>
				</>
			}
		>
			<WordField
				recap={recap}
				isActive={isActive}
				shape={defaultShape(heatmapConfig)}
			/>
			{view.isCurrentYear && (
				<p className="ktr-recap__author">
					I hope this plugin helped you write a little more this year.
					Thank you for using it!
					<a
						href="https://benjaminezequiel.com"
						target="_blank"
						rel="noopener"
					>
						Ezben
					</a>
				</p>
			)}
		</CardLayout>
	);
};

const DaysCard = ({ view: { recap }, heatmapConfig }: RecapCardProps) => (
	<CardLayout heading={`You wrote on ${days(recap.activeDays)}`}>
		<YearHeatmap recap={recap} heatmapConfig={heatmapConfig} />
		<StatStrip
			items={[
				{
					label: "Average",
					value: words(recap.averageWords),
					note: "Per day written",
				},
				{
					label: "Goal met",
					value: days(recap.goalDays),
					note: "In total",
				},
				{
					label: "Longest streak",
					value: days(recap.longestStreak),
					note: "Meeting your goal",
				},
			]}
		/>
	</CardLayout>
);

const MonthsCard = ({ view }: RecapCardProps) => {
	const { recap } = view;
	const peak = peakIndex(recap.months);
	return (
		<CardLayout
			heading={`${longMonth(peak)} was your biggest month`}
			text={
				<p>
					You added <Highlight>{words(recap.months[peak])}</Highlight>
					.
					{recap.bestDay && (
						<>
							{" "}
							Your best day was{" "}
							<Highlight>
								{formatDay(recap.bestDay.date)}
							</Highlight>
							, with {words(recap.bestDay.words)}.
						</>
					)}
				</p>
			}
		>
			<Columns
				title="By month"
				values={recap.months}
				average={averageMonth(view)}
				names={monthNames}
				className="is-months"
			/>
		</CardLayout>
	);
};

const RhythmCard = ({ view: { recap } }: RecapCardProps) => {
	const hour = peakIndex(recap.hours);
	const weekday = peakIndex(recap.weekdays);
	return (
		<CardLayout
			heading={`Your busiest hour starts at ${hourNames[hour]}`}
			text={
				<p>
					You added <Highlight>{words(recap.hours[hour])}</Highlight>{" "}
					in it over the year.{" "}
					<Highlight>{longWeekday(weekday)}</Highlight> was your
					busiest weekday.
				</p>
			}
		>
			<Columns
				title="By hour"
				values={recap.hours}
				names={hourNames}
				axis={hourAxis}
				className="is-hours"
			/>
			<Columns
				title="By weekday"
				values={recap.weekdays}
				names={weekdaysNames}
			/>
		</CardLayout>
	);
};

const LengthCard = ({ view: { recap } }: RecapCardProps) => {
	const [fontSize, setFontSize] = useState(DEFAULT_FONT_SIZE);
	const meters = lineLength(recap.totalChars, fontSize);
	const { passed, next } = getLandmarksAround(meters);
	const longest = next?.meters ?? meters;
	const bars = [
		...(passed ? [passed] : []),
		{ name: "Your year", meters },
		...(next ? [next] : []),
	];
	const novels = recap.totalWords / WORDS_PER_NOVEL;
	return (
		<CardLayout
			heading={`On one line, your year is ${formatDistance(meters)} long`}
			text={
				<>
					<p className="is-balanced">
						This is how far every character you added in{" "}
						{recap.year} would reach, printed on one long strip of
						paper.
					</p>
					<label className="ktr-recap__slider">
						<span>Text size</span>
						<input
							type="range"
							min={8}
							max={96}
							value={fontSize}
							onChange={(event) =>
								setFontSize(Number(event.target.value))
							}
						/>
						<output>{fontSize} pt</output>
					</label>
				</>
			}
		>
			<div className="ktr-recap__lengths">
				{bars.map(({ name, meters: length }) => {
					const share = length / longest;
					return (
						<div
							key={name}
							className={
								"ktr-recap__length" +
								(name === "Your year" ? " is-own" : "") +
								// Too short to hold its own value.
								(share < 0.2 ? " is-short" : "")
							}
						>
							<div>{name}</div>
							<div
								className="ktr-recap__dimension"
								style={{ width: `${share * 100}%` }}
							>
								<span>{formatDistance(length)}</span>
							</div>
						</div>
					);
				})}
				<div className="ktr-recap__ruler" aria-hidden="true" />
			</div>
			<StatStrip
				items={[
					{
						label: "Pages",
						value: Math.ceil(
							recap.totalWords / WORDS_PER_PAGE,
						).toLocaleString(),
						note: `${WORDS_PER_PAGE} words each`,
					},
					{
						label: "Novels",
						value: novels.toLocaleString(undefined, {
							maximumFractionDigits: novels < 0.1 ? 3 : 1,
						}),
						note: `${WORDS_PER_NOVEL.toLocaleString()} words each`,
					},
					{
						label: "Read aloud",
						value: formatDuration(
							recap.totalWords / SPOKEN_WORDS_PER_MINUTE,
						),
						note: `${SPOKEN_WORDS_PER_MINUTE} words a minute`,
					},
				]}
			/>
		</CardLayout>
	);
};

const NotesCard = ({
	view: { recap },
	noteExists,
	onOpenNote,
}: RecapCardProps) => {
	const [top] = recap.topFiles;
	const share = Math.round((top.words / recap.totalWords) * 100);
	return (
		<CardLayout
			heading={`${getFileNameWithoutExtension(top.filePath)} grew the most`}
			text={
				// Notes that lost words can push this out of range.
				share >= 1 &&
				share <= 100 && (
					<p>
						It holds <Highlight>{share}%</Highlight> of the words
						you added.
					</p>
				)
			}
		>
			<TopNotes
				files={recap.topFiles}
				noteExists={noteExists}
				onOpenNote={onOpenNote}
			/>
		</CardLayout>
	);
};

/** The recap in order. To add, remove or reorder cards, edit this list. */
export const RECAP_CARDS: RecapCard[] = [
	{ id: "intro", title: "Your year", component: IntroCard },
	{ id: "days", title: "Days", component: DaysCard },
	{ id: "months", title: "Months", component: MonthsCard },
	{ id: "rhythm", title: "Hours and weekdays", component: RhythmCard },
	{
		id: "length",
		title: "In real life",
		component: LengthCard,
		isAvailable: (recap) => recap.totalChars > 0 && recap.totalWords > 0,
	},
	{
		id: "notes",
		title: "Top notes",
		component: NotesCard,
		isAvailable: (recap) => recap.topFiles.length > 0,
	},
	{ id: "overview", title: "Overview", component: OverviewCard },
	{ id: "share", title: "Your card", component: ShareCard },
];
