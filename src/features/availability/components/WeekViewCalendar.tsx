import dayjs, { type Dayjs } from "dayjs";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { deleteSchedule } from "@/features/availability/schedule.keys";
import { useSchedules } from "@/features/availability/schedule.query";
import type { ScheduleType } from "@/features/availability/schedule.type";
import { useMyShifts } from "@/features/shift-list-worker/my-shifts.query";
import { useTheme } from "@/hooks/contexts/theme.context";
import "dayjs/locale/vi";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity } from "react-native";
import { Calendar, type ICalendarEventBase } from "react-native-big-calendar";
import AddScheduleModal from "../../../components/modals/AddSchedule";
import ScheduleActionModal from "../../../components/modals/ScheduleAction";
import Text from "../../../components/ui/text";
import View from "../../../components/ui/view";

interface CalendarEvent extends ICalendarEventBase {
	scheduleId: string;
	isShift?: boolean;
}

/**
 * One event per day a window touches, clipped to that day.
 *
 * react-native-big-calendar sizes an event purely from its own duration, and
 * treats midnight-to-midnight as an *all-day* event — `isAllDayEvent` checks
 * exactly that — which sends it to the thin strip above the grid instead of the
 * day column. That strip is the sliver a full-day schedule showed up as.
 *
 * Splitting here rather than storing shorter windows: the server needs the
 * half-open midnight-to-midnight range to merge consecutive days into one.
 *
 * A window ending exactly at the next midnight yields a single segment, because
 * the loop stops before a zero-length one.
 */
function splitByDay(
	event: CalendarEvent,
	fullDayLabel: string,
): CalendarEvent[] {
	const segments: CalendarEvent[] = [];
	const end = dayjs(event.end);
	let cursor = dayjs(event.start);

	while (cursor.isBefore(end)) {
		const dayEnd = cursor.endOf("day");
		// Starts at midnight and runs to the end of the day or beyond: the block
		// fills its column, where "09:00 - 23:59" would read as an odd stretch
		// rather than the whole day it is.
		const coversWholeDay =
			cursor.isSame(cursor.startOf("day")) && !end.isBefore(dayEnd);
		segments.push({
			...event,
			title: coversWholeDay ? fullDayLabel : event.title,
			start: cursor.toDate(),
			end: (end.isBefore(dayEnd) ? end : dayEnd).toDate(),
		});
		cursor = cursor.add(1, "day").startOf("day");
	}
	return segments;
}

const MONTH_KEYS = [
	"january",
	"february",
	"march",
	"april",
	"may",
	"june",
	"july",
	"august",
	"september",
	"october",
	"november",
	"december",
] as const;

const WeekCalendarView = () => {
	const { t } = useTranslation();
	const { colors, isDark } = useTheme();
	const { auth } = useAuth().state;

	const schedules = useSchedules().data ?? [];
	const shifts = useMyShifts().data ?? [];

	const [showAddModal, setShowAddModal] = useState(false);
	const [showActionModal, setShowActionModal] = useState(false);
	const [selectedSchedule, setSelectedSchedule] = useState<ScheduleType | null>(
		null,
	);
	const [selectedDate, setSelectedDate] = useState<Dayjs | null>(null);
	const [selectedHour, setSelectedHour] = useState<number | null>(null);
	const [currentDate, setCurrentDate] = useState(() => dayjs().toDate());

	// ... (Logic for clipSchedulesAgainstShifts remains identical)
	const clipSchedulesAgainstShifts = () => {
		const result: CalendarEvent[] = [];
		for (const schedule of schedules) {
			const schedStart = schedule.startTime.toDate().getTime();
			const schedEnd = schedule.endTime.toDate().getTime();
			const overlappingShifts = shifts.filter((shift) => {
				const shiftStart = shift.startTime.getTime();
				const shiftEnd = shift.endTime.getTime();
				return shiftStart < schedEnd && shiftEnd > schedStart;
			});

			if (overlappingShifts.length === 0) {
				result.push({
					scheduleId: schedule.id,
					title: "",
					start: schedule.startTime.toDate(),
					end: schedule.endTime.toDate(),
				});
				continue;
			}

			const sortedShifts = [...overlappingShifts].sort(
				(a, b) => a.startTime.getTime() - b.startTime.getTime(),
			);
			let freeIntervals = [{ start: schedStart, end: schedEnd }];

			for (const shift of sortedShifts) {
				const shiftStart = shift.startTime.getTime();
				const shiftEnd = shift.endTime.getTime();
				const newIntervals: { start: number; end: number }[] = [];

				for (const interval of freeIntervals) {
					if (shiftStart <= interval.start && shiftEnd >= interval.end)
						continue;
					else if (shiftStart > interval.start && shiftEnd < interval.end) {
						newIntervals.push({ start: interval.start, end: shiftStart });
						newIntervals.push({ start: shiftEnd, end: interval.end });
					} else if (
						shiftStart <= interval.start &&
						shiftEnd > interval.start
					) {
						newIntervals.push({ start: shiftEnd, end: interval.end });
					} else if (shiftStart < interval.end && shiftEnd >= interval.end) {
						newIntervals.push({ start: interval.start, end: shiftStart });
					} else {
						newIntervals.push(interval);
					}
				}
				freeIntervals = newIntervals;
			}

			for (const interval of freeIntervals) {
				result.push({
					scheduleId: schedule.id,
					title: "",
					start: new Date(interval.start),
					end: new Date(interval.end),
				});
			}
		}
		return result;
	};

	const calendarEvents: CalendarEvent[] = [
		// Split by day like the schedules: a shift past midnight would otherwise
		// count as multi-day and go to the all-day strip, which is hidden below.
		...shifts.flatMap((s) =>
			splitByDay(
				{
					scheduleId: s.id,
					title: s.title || "",
					start: s.startTime,
					isShift: true,
					end: s.endTime,
				},
				s.title || "",
			),
		),
		...clipSchedulesAgainstShifts().flatMap((schedule) =>
			splitByDay(schedule, t("screens.availability.fullDay")),
		),
	];

	const goToPreviousWeek = () =>
		setCurrentDate((d) => dayjs(d).subtract(1, "week").toDate());
	const goToNextWeek = () =>
		setCurrentDate((d) => dayjs(d).add(1, "week").toDate());
	const goToCurrentWeek = () => setCurrentDate(dayjs().toDate());
	const isCurrentWeek = () => dayjs(currentDate).isSame(dayjs(), "week");

	const onScheduleDelete = async (scheduleId: string) => {
		setSelectedSchedule(null);
		if (!auth) return;
		await deleteSchedule({ scheduleId, token: auth.session.token });
	};

	const handleEventPress = (event: CalendarEvent) => {
		const schedule = schedules.find((s) => s.id === event.scheduleId);
		if (!schedule) return;
		setSelectedSchedule(schedule);
		setShowActionModal(true);
	};

	const handleCellPress = (date: Date) => {
		const d = dayjs(date);
		if (d.add(1, "hour").isBefore(dayjs())) return;
		setSelectedDate(d);
		setSelectedHour(d.hour());
		setShowAddModal(true);
	};

	const handleEdit = () => {
		if (!selectedSchedule) return;
		setSelectedDate(selectedSchedule.startTime);
		setSelectedHour(selectedSchedule.startTime.hour());
		setShowAddModal(true);
	};

	const initialStartDate = (): Dayjs | undefined => {
		if (selectedSchedule) return selectedSchedule.startTime;
		if (selectedDate && selectedHour !== null)
			return selectedDate.hour(selectedHour).startOf("hour");
		return undefined;
	};

	const initialEndDate = (): Dayjs | undefined => {
		if (selectedSchedule) return selectedSchedule.endTime;
		if (selectedDate && selectedHour !== null)
			return selectedDate.hour(selectedHour + 1).startOf("hour");
		return undefined;
	};

	const weekStart = dayjs(currentDate).startOf("week");

	return (
		<View surface="background" style={styles.container}>
			<View
				surface="background"
				style={[styles.navigation, { borderBottomColor: colors.border }]}
			>
				<TouchableOpacity onPress={goToPreviousWeek} style={styles.navButton}>
					<Text style={[styles.navButtonText, { color: colors.primary }]}>
						←
					</Text>
				</TouchableOpacity>

				<View surface="transparent" style={styles.centerContainer}>
					<Text variant="subheading" style={styles.weekText}>
						{t(`calendar.months.${MONTH_KEYS[weekStart.month()]}`)}{" "}
						{weekStart.year()}
					</Text>
					{!isCurrentWeek() && (
						<TouchableOpacity
							onPress={goToCurrentWeek}
							style={[styles.todayButton, { backgroundColor: colors.primary }]}
						>
							<Text style={styles.todayButtonText}>
								{t("screens.availability.today")}
							</Text>
						</TouchableOpacity>
					)}
				</View>

				<TouchableOpacity onPress={goToNextWeek} style={styles.navButton}>
					<Text style={[styles.navButtonText, { color: colors.primary }]}>
						→
					</Text>
				</TouchableOpacity>
			</View>

			<Calendar<CalendarEvent>
				locale="vi"
				mode="week"
				events={calendarEvents}
				date={currentDate}
				weekStartsOn={1}
				// Nothing here is an all-day event (see splitByDay), and the strip it
				// leaves under the dates is an empty row that sets the header apart from
				// its columns.
				showAllDayEventCell={false}
				// The day header (weekday + a 36px date circle, about 58px) is as tall as
				// one hour row; at 45 it overflowed and sat off its column.
				hourRowHeight={60}
				headerContentStyle={{
					height: 70,
					justifyContent: "space-between",
				}}
				headerContainerStyle={{
					paddingBottom: 6,
				}}
				dayHeaderHighlightColor="#FFFFFF"
				overlapOffset={0}
				eventCellStyle={(event) => ({
					backgroundColor: event.isShift ? colors.success : colors.primary,
					borderRadius: 4,
					borderWidth: 1,
					borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.05)",
					zIndex: event.isShift ? 10 : 1,
				})}
				height={600}
				onPressEvent={handleEventPress}
				onPressCell={handleCellPress}
				scrollOffsetMinutes={480}
				showTime
				onSwipeEnd={(start) => setCurrentDate(start)}
				theme={{
					palette: {
						primary: { main: colors.primary, contrastText: "#FFFFFF" },
						nowIndicator: colors.danger,
						gray: {
							100: colors.background, // Background of the whole calendar
							200: colors.border, // Lines between hours
							300: colors.border, // Lines between days
							500: colors.textMuted, // Time labels
							800: colors.text, // Header dates
						},
					},
				}}
			/>

			<AddScheduleModal
				selectedSchedule={selectedSchedule}
				visible={showAddModal}
				onVisibleChange={(visible) => {
					setShowAddModal(visible);
					if (!visible) {
						setSelectedSchedule(null);
						setSelectedDate(null);
						setSelectedHour(null);
					}
				}}
				initialStartDate={initialStartDate()}
				initialEndDate={initialEndDate()}
			/>

			<ScheduleActionModal
				visible={showActionModal}
				onVisibleChange={setShowActionModal}
				schedule={selectedSchedule}
				onDelete={onScheduleDelete}
				onEdit={handleEdit}
			/>
		</View>
	);
};

export default WeekCalendarView;

const styles = StyleSheet.create({
	container: { flex: 1 },
	navigation: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		paddingHorizontal: 16,
		paddingVertical: 12,
		borderBottomWidth: 1,
	},
	navButton: { padding: 8, minWidth: 40 },
	navButtonText: { fontSize: 24, fontWeight: "600" },
	centerContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
	weekText: {
		marginBottom: 4,
	},
	todayButton: {
		paddingHorizontal: 12,
		paddingVertical: 4,
		borderRadius: 12,
		marginTop: 4,
	},
	todayButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "600" },
});
