import { moment as _moment } from "obsidian";

const moment = _moment as unknown as typeof _moment.default;

export function getRelativeDate(daysOffset: number) {
	return moment().add(daysOffset, "days");
}

export function getLastSevenDays() {
	return moment().subtract(7, "days").startOf("day");
}

export function getLastThirthyDays() {
	return moment().subtract(30, "days").startOf("day");
}
export function getLastYearInDays() {
	return moment().subtract(365, "days").startOf("day");
}

export function getStartOfWeek(date: Date, weekStart: number = 1): Date {
	// weekStart is an ISO weekday (1 = Monday … 7 = Sunday). Go back from
	// the current ISO weekday to the most recent `weekStart` day; setting
	// isoWeekday(7) directly would pick the *upcoming* Sunday instead.
	const m = moment(date).startOf("day");
	let delta = m.isoWeekday() - weekStart;
	if (delta < 0) delta += 7;
	return m.subtract(delta, "days").toDate();
}

export function getStartOfMonth(date: Date) {
	return moment(date).startOf("month").toDate();
}

export function getStartOfYear(date: Date) {
	return moment(date).startOf("year").toDate();
}
export function getLastDay() {
	return moment().subtract(1, "day");
}
export function floorMomentToFive(m: ReturnType<typeof moment>) {
	const ms = 1000 * 60 * 5;
	return moment(Math.floor(m.valueOf() / ms) * ms);
}

export const formatDate = (date: Date): string => {
	return moment(date).format("YYYY-MM-DD");
};

/** The plugin's "today" as a date: `now` shifted back by `dayStartHour`
 * hours, so a day starting at 04:00 still counts 02:00 as yesterday. */
export function shiftedDate(date: Date, dayStartHour: number): Date {
	const shifted = new Date(date);
	if (dayStartHour > 0) shifted.setHours(shifted.getHours() - dayStartHour);
	return shifted;
}

export function getDateBasedOnIndex(index: number) {
	const today = moment();
	const monday = today.clone().startOf("isoWeek"); // isoWeek starts on Monday
	return monday.clone().add(index, "days").format("YYYY-MM-DD");
}

export function getCurrentTimeKey() {
	return floorMomentToFive(moment()).format("HH:mm");
}
