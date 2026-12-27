import React, { useCallback, useMemo, useState } from "react";
import { getDotGrid, type YearRecap } from "@/core/yearRecap";
import { LiquidDots } from "./LiquidDots";
import type { DotShape } from "./looks";
import { formatDay, words } from "./parts";

/** Space per dot, in pixels. The second is for years with few words. */
const PITCH = 10;
const MAX_PITCH = 28;
/** Without WebGL the dots are elements, so there are fewer. */
const FALLBACK_DOTS = 600;

/** The year's words as a field of dots. Each dot is the same number of
 * words, in the order they were written; pointing at one says when. */
export const WordField = ({
	recap,
	isActive,
	shape,
}: {
	recap: YearRecap;
	isActive: boolean;
	shape: DotShape;
}) => {
	const total = recap.totalWords;
	const [dots, setDots] = useState(() => Math.min(total, FALLBACK_DOTS));
	const [selected, setSelected] = useState(-1);

	/** Words written up to and including each day. */
	const history = useMemo(() => {
		let written = 0;
		return Object.keys(recap.days)
			.sort()
			.map((date) => ({ date, written: (written += recap.days[date]) }));
	}, [recap]);
	const getGrid = useCallback(
		(width: number, height: number) =>
			getDotGrid(width, height, total, PITCH, MAX_PITCH),
		[total],
	);

	if (total <= 0) return null;
	const wordsPerDot = total / Math.max(dots, 1);
	const reached = Math.round((selected + 1) * wordsPerDot);
	const day =
		selected >= 0 && history.find(({ written }) => written >= reached);
	return (
		<figure className="ktr-recap__field">
			<LiquidDots
				isActive={isActive}
				shape={shape}
				getGrid={getGrid}
				onDots={setDots}
				onSelect={setSelected}
				fallback={
					<div className="ktr-recap__dot-grid" aria-hidden="true">
						{Array.from({ length: dots }, (_, i) => (
							<span key={i} />
						))}
					</div>
				}
			/>
			<figcaption className="ktr-recap__detail">
				{day
					? `You reached ${words(reached)} on ${formatDay(day.date)}.`
					: `Each dot is ${Number.isInteger(wordsPerDot) ? "" : "about "}${words(Math.round(wordsPerDot))}.`}
			</figcaption>
		</figure>
	);
};
