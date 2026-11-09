import {
	type DayOfWeekType,
	DayOfWeekTypes,
} from "../../common/types/recurence.type";

/**
 * Converts a JavaScript Date getDay() number (0=Sunday, 1=Monday, ..., 6=Saturday) to DayOfWeekType
 */
export function getDayWeekFromNumber(dayNumber: number): DayOfWeekType {
	const DAY_ORDER: DayOfWeekType[] = [
		DayOfWeekTypes.Sunday,
		DayOfWeekTypes.Monday,
		DayOfWeekTypes.Tuesday,
		DayOfWeekTypes.Wednesday,
		DayOfWeekTypes.Thursday,
		DayOfWeekTypes.Friday,
		DayOfWeekTypes.Saturday,
	];

	if (dayNumber < 0 || dayNumber > 6) {
		throw new Error("Invalid day number, must be 0-6");
	}
	return DAY_ORDER[dayNumber];
}

/**
 * Gets the translation for a day of week, using the provided i18n t function
 * @param format 'short' or 'long' format
 * @param day DayOfWeekType
 * @param t i18next t function
 */
export function getDayWeekTranslation(
	format: "short" | "long",
	day: DayOfWeekType,
	t: (key: string) => string,
): string {
	return t(`calendar.days.${format}.${day}`);
}
