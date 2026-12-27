import React, { useEffect, useMemo, useRef, useState } from "react";
import { getRecapDays, type YearRecap } from "@/core/yearRecap";
import { drawValueDots } from "./drawing";
import { LiquidDots } from "./LiquidDots";
import type { DotShape } from "./looks";
import { days, formatDay, words, type RecapCardProps } from "./parts";
import { getShareGrid } from "./shareImage";

/** The lines that can be changed on the card. */
interface ShareText {
	name: string;
	caption: string;
	note: string;
}

const defaultText = (recap: YearRecap): ShareText => ({
	name: "",
	caption: `words written in ${recap.year}`,
	note: `${days(recap.activeDays)} of writing`,
});

const Editable = ({
	className,
	label,
	value,
	placeholder,
	maxLength,
	onChange,
}: {
	className: string;
	label: string;
	value: string;
	placeholder: string;
	maxLength: number;
	onChange: (value: string) => void;
}) => (
	<label className={`ktr-recap__share-input ${className}`}>
		<span className="ktr-recap__hidden">{label}</span>
		{/* Gives the box the width of the text, in every version. */}
		<span className="ktr-recap__share-size" aria-hidden="true">
			{value || placeholder}
		</span>
		<input
			type="text"
			data-share-text
			value={value}
			placeholder={placeholder}
			maxLength={maxLength}
			spellCheck={false}
			onChange={(event) => onChange(event.target.value)}
			onKeyDown={(event) => {
				if (event.key === "Enter") event.currentTarget.blur();
			}}
		/>
	</label>
);

/** The days without WebGL, or before it starts. */
const StillDays = ({
	values,
	shape,
}: {
	values: number[];
	shape: DotShape;
}) => {
	const ref = useRef<HTMLCanvasElement>(null);
	useEffect(() => {
		const canvas = ref.current;
		const win = canvas?.ownerDocument.defaultView;
		const context = canvas?.getContext("2d");
		if (!canvas || !win || !context) return;
		const draw = () => {
			const ratio = win.devicePixelRatio || 1;
			canvas.width = Math.round(canvas.clientWidth * ratio);
			canvas.height = Math.round(canvas.clientHeight * ratio);
			drawValueDots(context, win.getComputedStyle(canvas).color, values, {
				left: 0,
				top: 0,
				...getShareGrid(canvas.width, canvas.height),
				shape,
			});
		};
		draw();
		win.addEventListener("resize", draw);
		return () => win.removeEventListener("resize", draw);
		// After every render, because the color can also have changed.
	});
	return (
		<div className="ktr-recap__canvas">
			<canvas ref={ref} aria-hidden="true" />
		</div>
	);
};

/** A portrait card to share: the heatmap taken apart into one dot per day.
 * What is on it is what the image shows, and some of its text can be
 * changed. */
export const ShareCard = ({
	view: { recap },
	dotShape,
	isActive,
}: RecapCardProps) => {
	const [texts, setTexts] = useState(() => defaultText(recap));
	const [selected, setSelected] = useState(-1);
	const recapDays = useMemo(() => getRecapDays(recap), [recap]);
	const values = useMemo(
		() => recapDays.map(({ value }) => value),
		[recapDays],
	);
	useEffect(() => {
		// The other lines are about the year; the name stays.
		setTexts(({ name }) => ({ ...defaultText(recap), name }));
	}, [recap]);
	const change = (part: Partial<ShareText>) =>
		setTexts((current) => ({ ...current, ...part }));

	const total = recap.totalWords.toLocaleString();
	const day = recapDays[selected];
	return (
		<div className="ktr-recap__share">
			<div className="ktr-recap__share-page">
				<header>
					<h2 data-share-text>Keep the Rhythm</h2>
					<Editable
						className="is-name"
						label="Name"
						value={texts.name}
						placeholder="Your name"
						maxLength={28}
						onChange={(name) => change({ name })}
					/>
				</header>
				<div className="ktr-recap__share-field">
					<LiquidDots
						isActive={isActive}
						shape={dotShape}
						getGrid={getShareGrid}
						values={values}
						onSelect={setSelected}
						fallback={
							<StillDays values={values} shape={dotShape} />
						}
					/>
					{day && (
						<div className="ktr-recap__share-day">
							{formatDay(day.date)}, {words(day.words)}
						</div>
					)}
				</div>
				<div
					className="ktr-recap__share-total"
					data-share-text
					style={
						{
							"--characters": total.length,
						} as React.CSSProperties
					}
				>
					{total}
				</div>
				<Editable
					className="is-caption"
					label="Text under the total"
					value={texts.caption}
					placeholder="Add a caption"
					maxLength={40}
					onChange={(caption) => change({ caption })}
				/>
				<Editable
					className="is-note"
					label="Last line"
					value={texts.note}
					placeholder="Add a line"
					maxLength={56}
					onChange={(note) => change({ note })}
				/>
			</div>
		</div>
	);
};
