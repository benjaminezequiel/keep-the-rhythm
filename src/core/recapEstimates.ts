/** Playful conversions of a year's writing. Every constant is a round
 * assumption, and the interface states it next to the number. */

export const WORDS_PER_PAGE = 250;
export const WORDS_PER_NOVEL = 80_000;
export const SPOKEN_WORDS_PER_MINUTE = 150;

/** One typographic point (1/72 inch) in meters. */
const METERS_PER_POINT = 0.0254 / 72;
/** Average width of a character, spaces included, relative to its size. */
const CHARACTER_WIDTH = 0.5;

/** Length of the text on one single line, in meters. */
export const lineLength = (characters: number, fontSize: number): number =>
	Math.max(characters, 0) * CHARACTER_WIDTH * fontSize * METERS_PER_POINT;

export interface Landmark {
	name: string;
	meters: number;
}

/** Shortest first. */
const LANDMARKS: Landmark[] = [
	{ name: "A bus", meters: 12 },
	{ name: "A soccer field", meters: 105 },
	{ name: "The Eiffel Tower", meters: 330 },
	{ name: "The Burj Khalifa", meters: 828 },
	{ name: "The Golden Gate Bridge", meters: 2_737 },
	{ name: "Mount Everest", meters: 8_849 },
	{ name: "A marathon", meters: 42_195 },
	{ name: "The Suez Canal", meters: 193_300 },
	{ name: "The Grand Canyon", meters: 446_000 },
];

/** The nearest landmarks on each side of a length. */
export function getLandmarksAround(meters: number): {
	passed: Landmark | null;
	next: Landmark | null;
} {
	const nextIndex = LANDMARKS.findIndex((mark) => mark.meters > meters);
	if (nextIndex === -1) {
		return { passed: LANDMARKS[LANDMARKS.length - 1], next: null };
	}
	return {
		passed: LANDMARKS[nextIndex - 1] ?? null,
		next: LANDMARKS[nextIndex],
	};
}

export function formatDistance(meters: number): string {
	if (meters >= 10_000)
		return `${Math.round(meters / 1000).toLocaleString()} km`;
	if (meters >= 10) return `${Math.round(meters).toLocaleString()} m`;
	return `${meters.toLocaleString(undefined, { maximumFractionDigits: 1 })} m`;
}

export function formatDuration(minutes: number): string {
	if (minutes < 1) return "Under 1 min";
	if (minutes < 60) return `${Math.round(minutes)} min`;
	return `${Math.round(minutes / 60).toLocaleString()} h`;
}
