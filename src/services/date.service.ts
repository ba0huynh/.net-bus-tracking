import dayjs from "dayjs";
import type { Language } from "@/i18n";

type DateTemplate = "time" | "date" | "datetime";
const TEMPLATE_FORMATS: Record<DateTemplate, Intl.DateTimeFormatOptions> = {
	time: {
		hour: "2-digit",
		minute: "2-digit",
	},
	date: {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	},
	datetime: {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
	},
};
export function formatDate({
	date,
	locale = "vi",
	formatOptions,
	template,
}: {
	date: Date | string;
	locale?: Language;
	formatOptions?: Intl.DateTimeFormatOptions;
	template?: DateTemplate;
}): string {
	const dateObj = typeof date === "string" ? toDate(date) : date;
	const templateFormat = template ? TEMPLATE_FORMATS[template] : {};
	// Get base options from template
	const options: Intl.DateTimeFormatOptions = {
		...templateFormat,
		...formatOptions,
	};
	const formatter = new Intl.DateTimeFormat(locale, options);
	return formatter.format(dateObj);
}
export function toDate(dateStr?: string | Date | number): Date {
	// Fast path: already a Date object
	if (dateStr instanceof Date) {
		return isNaN(dateStr.getTime()) ? new Date() : dateStr;
	}

	// Fast path: undefined/null returns current date
	if (!dateStr) return new Date();

	// Handle number (timestamp)
	if (typeof dateStr === "number") {
		const date = new Date(dateStr);
		return isNaN(date.getTime()) ? new Date() : date;
	}

	// Validate string input
	if (typeof dateStr !== "string") {
		if (__DEV__) {
			console.warn(`[DateUtils] Invalid input type: ${typeof dateStr}`);
		}
		return new Date();
	}

	// Trim whitespace for better parsing
	const trimmed = dateStr.trim();
	if (!trimmed) return new Date();

	// Normalize common backend date formats
	// Replace space with 'T' for ISO format
	// Handle timezone suffixes like "+00" or "+00:00"
	const normalized = trimmed
		.replace(/\s+/g, "T") // space -> T
		.replace(/(\.\d{3})\d+/, "$1") // truncate microseconds to ms
		.replace(/\+00$/, "+00:00"); // +00 -> +00:00

	// Try parsing the normalized string
	let date = new Date(normalized);

	// Fallback: try original string if normalization failed
	if (isNaN(date.getTime())) {
		date = new Date(trimmed);
	}

	// Final validation
	if (isNaN(date.getTime())) {
		if (__DEV__) {
			console.warn(`[DateUtils] Invalid date string: "${dateStr}"`);
		}
		return new Date(); // Return current date as fallback
	}

	return date;
}
export function toDayjs(dateStr?: string | Date | number) {
	return dayjs(toDate(dateStr));
}
export default class DateServices {
	public static toDate = toDate;
	public static toDayjs = toDayjs;

	public static getTimeAgo({ date }: { date: string | Date }) {
		const now = new Date();
		const past = typeof date === "string" ? new Date(date) : date;

		// difference in milliseconds
		const diffMs = now.getTime() - past.getTime();

		// convert differences
		const diffSeconds = Math.floor(diffMs / 1000);
		const diffMinutes = Math.floor(diffSeconds / 60);
		const diffHours = Math.floor(diffMinutes / 60);
		const diffDays = Math.floor(diffHours / 24);
		if (diffDays > 7) {
			return DateServices.format({
				date,
				formatOptions: { day: "2-digit", year: "numeric" },
			});
		}
		if (diffDays > 0) return `${diffDays} ngày trước`;
		if (diffHours > 0) return `${diffHours} giờ trước`;
		if (diffMinutes > 0) return `${diffMinutes} phút trước`;
		return `${diffSeconds} giây trước`;
	}

	public static format = formatDate;
}
