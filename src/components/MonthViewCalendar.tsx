import dayjs from "dayjs";
import { useState } from "react";
import { Calendar, LocaleConfig } from "react-native-calendars";
import type { MarkedDates } from "react-native-calendars/src/types";
import { shadow } from "@/common/styles/shadow";
import { useMyShifts } from "@/features/shift-list-worker/my-shifts.query";
import { useTheme } from "@/hooks/contexts/theme.context"; // Import your theme hook

// Configure Vietnamese locale (remains the same)
LocaleConfig.locales["vi"] = {
	monthNames: [
		"Tháng 1",
		"Tháng 2",
		"Tháng 3",
		"Tháng 4",
		"Tháng 5",
		"Tháng 6",
		"Tháng 7",
		"Tháng 8",
		"Tháng 9",
		"Tháng 10",
		"Tháng 11",
		"Tháng 12",
	],
	monthNamesShort: [
		"Th.1",
		"Th.2",
		"Th.3",
		"Th.4",
		"Th.5",
		"Th.6",
		"Th.7",
		"Th.8",
		"Th.9",
		"Th.10",
		"Th.11",
		"Th.12",
	],
	dayNames: ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"],
	dayNamesShort: ["CN", "T2", "T3", "T4", "T5", "T6", "T7"],
	today: "Hôm nay",
};
LocaleConfig.defaultLocale = "vi";

interface MonthCalendarProps {
	onDateSelect?: (date: Date) => void;
	initialDate?: Date;
	/** Earliest selectable day; earlier ones are shown but disabled. */
	minDate?: Date;
	/** Latest selectable day; later ones are shown but disabled. */
	maxDate?: Date;
	/**
	 * Dots on the days the viewer works. Off for pickers choosing a date for
	 * something else, where the viewer's own shifts mean nothing.
	 */
	markShifts?: boolean;
	/**
	 * Drops the raised-card look. The shadow and border are there to lift the
	 * calendar off a page; inside a popup, which already is a card, they only
	 * draw a second edge around it.
	 */
	flat?: boolean;
}

export default function MonthViewCalendar({
	onDateSelect,
	initialDate,
	minDate,
	maxDate,
	markShifts = true,
	flat = false,
}: MonthCalendarProps) {
	const { colors, isDark } = useTheme(); // Access theme colors
	const [selectedDate, setSelectedDate] = useState<string>("");
	// Marks what a screen has already read; a date picker is not a reason to
	// read the worker's shifts.
	const shifts = useMyShifts({ fetch: false }).data ?? [];
	const today = dayjs().format("YYYY-MM-DD");
	const initialDateString = initialDate
		? dayjs(initialDate).format("YYYY-MM-DD")
		: today;

	const markedDates: MarkedDates = {};

	// Build markedDates logic
	(markShifts ? shifts : []).forEach((shift) => {
		const dateString = dayjs(shift.startTime).format("YYYY-MM-DD");
		markedDates[dateString] = {
			...markedDates[dateString],
			marked: true,
			// Use theme primary for dots
			dotColor: selectedDate === dateString ? "#FFFFFF" : colors.primary,
		};
	});

	if (selectedDate) {
		markedDates[selectedDate] = {
			...markedDates[selectedDate],
			selected: true,
			selectedColor: colors.primary,
			dotColor: "#FFFFFF",
		};
	}

	const handleDayPress = (day: { dateString: string; timestamp: number }) => {
		setSelectedDate(day.dateString);
		onDateSelect?.(new Date(day.timestamp));
	};

	return (
		<Calendar
			initialDate={initialDateString}
			current={initialDateString}
			minDate={minDate ? dayjs(minDate).format("YYYY-MM-DD") : undefined}
			maxDate={maxDate ? dayjs(maxDate).format("YYYY-MM-DD") : undefined}
			onDayPress={handleDayPress}
			markedDates={markedDates}
			enableSwipeMonths
			// Theming the calendar internals
			theme={{
				backgroundColor: colors.surface,
				calendarBackground: colors.surface,

				// Text Colors
				monthTextColor: colors.text,
				dayTextColor: colors.text,
				textSectionTitleColor: colors.textMuted,
				textDisabledColor: isDark ? "#444" : "#D1D1D6",

				// Selected Day
				selectedDayBackgroundColor: colors.primary,
				selectedDayTextColor: "#FFFFFF",

				// Today
				todayTextColor: colors.primary,

				// Arrows
				arrowColor: colors.primary,

				// Font Styles
				textMonthFontSize: 18,
				textMonthFontWeight: "bold",
				textDayFontSize: 16,
				textDayHeaderFontWeight: "600",

				// Dots
				dotColor: colors.primary,
				selectedDotColor: "#FFFFFF",
			}}
			style={{
				borderRadius: flat ? 0 : 16,
				paddingBottom: 12,
				alignSelf: "stretch",
				...(flat
					? {}
					: {
							// Elevation/Shadows
							...shadow({
								color: "#000",
								offsetX: 0,
								offsetY: 4,
								opacity: isDark ? 0.3 : 0.1,
								blur: 10,
								elevation: 5,
							}),
							// Add a subtle border in dark mode for definition
							borderWidth: isDark ? 1 : 0,
							borderColor: colors.border,
						}),
			}}
		/>
	);
}
