import { Unit } from "@/defs/types";

/** One line describing a day: "1,234 words in 5 notes · Goal met". */
export function describeEntries(
	deltas: number[],
	unit: Unit,
	goalMet: boolean,
): string {
	const total = deltas.reduce((sum, delta) => sum + delta, 0);
	const plural = (count: number, noun: string) =>
		`${count.toLocaleString()} ${noun}${count === 1 ? "" : "s"}`;
	const summary = `${plural(total, unit.toLowerCase())} in ${plural(deltas.length, "note")}`;
	return goalMet ? `${summary} · Goal met` : summary;
}
