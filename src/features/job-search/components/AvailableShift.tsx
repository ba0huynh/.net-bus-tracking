import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { JobSearchType } from "../search.type";

interface UpComingDay {
	date: Date;
	weekdayLabel: string;
	dayNumber: number;
	iso: string;
}

const VI_WEEKDAYS: Record<number, string> = {
	0: "CN",
	1: "T2",
	2: "T3",
	3: "T4",
	4: "T5",
	5: "T6",
	6: "T7",
};

const EN_WEEKDAYS: Record<number, string> = {
	0: "Sun",
	1: "Mon",
	2: "Tue",
	3: "Wed",
	4: "Thu",
	5: "Fri",
	6: "Sat",
};

function getUpcomingDays(isEn: boolean): UpComingDay[] {
	const days: UpComingDay[] = [];
	const today = new Date();
	const weekdayMap = isEn ? EN_WEEKDAYS : VI_WEEKDAYS;

	for (let i = 0; i < 7; i++) {
		const d = new Date(today);
		d.setDate(today.getDate() + i);
		days.push({
			date: d,
			weekdayLabel: weekdayMap[d.getDay()] ?? "",
			dayNumber: d.getDate(),
			iso: toDateKey(d),
		});
	}
	return days;
}

function toDateKey(d: Date) {
	return `${d.getDate()}-${d.getMonth()}-${d.getFullYear()} `;
}

const AvailableShift = ({
	job,
	onPress,
}: {
	job: JobSearchType;
	onPress?: () => void;
}) => {
	const { i18n, t } = useTranslation();
	const isEn = i18n.language?.startsWith("en");
	const UPCOMING_DAYS = getUpcomingDays(isEn);

	// `shifts` is cut at 20, so on a busy job it only covers the first day or two;
	// `shiftDays` has one entry per day that has shifts.
	const shiftDays = [
		...job.shifts.map((shift) => shift.startTime),
		...(job.shiftDays ?? []),
	].map((start) => toDateKey(new Date(start)));

	return (
		<TouchableOpacity
			activeOpacity={0.7}
			onPress={onPress}
			disabled={!onPress}
			accessibilityRole={onPress ? "button" : undefined}
			accessibilityLabel={onPress ? t("jobCard.shiftsButton") : undefined}
			style={styles.calendarSection}
		>
			<View style={styles.calendarRow}>
				{UPCOMING_DAYS.map((day) => {
					const iso = shiftDays.includes(day.iso);
					return (
						<View style={styles.dayColumn} key={day.iso}>
							<Text style={styles.dayLabel}>{day.weekdayLabel}</Text>
							<View
								style={[
									styles.dayBox,
									iso ? styles.dayBoxActive : styles.dayBoxInactive,
								]}
							>
								<Text
									style={[
										styles.dayNumber,
										iso ? styles.dayNumberActive : styles.dayNumberInactive,
									]}
								>
									{day.dayNumber}
								</Text>
							</View>
						</View>
					);
				})}
			</View>
		</TouchableOpacity>
	);
};

export default AvailableShift;

const styles = StyleSheet.create({
	calendarSection: {
		marginVertical: 16,
	},
	calendarRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		gap: 8,
	},
	dayColumn: {
		alignItems: "center",
		gap: 4,
	},
	dayLabel: {
		fontSize: 12,
		textAlign: "center",
	},
	dayBox: {
		width: 32,
		height: 32,
		borderRadius: 8,
		justifyContent: "center",
		alignItems: "center",
	},
	dayBoxActive: {
		backgroundColor: "#2563EB",
	},
	dayBoxInactive: {
		backgroundColor: "rgba(128,128,128,0.08)",
	},
	dayNumber: {
		fontSize: 13,
		fontWeight: "600",
		textAlign: "center",
		textAlignVertical: "center",
		includeFontPadding: false,
	},
	dayNumberActive: {
		color: "#fff",
	},
	dayNumberInactive: {},
});
