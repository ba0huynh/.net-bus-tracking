import dayjs, { type Dayjs } from "dayjs";
import { Calendar, Clock, Repeat } from "lucide-react-native";
import type React from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	KeyboardAvoidingView,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import {
	DaysOfWeekEnum,
	type RecurrenceConfig,
} from "@/common/interfaces/employer/Shift";
import { useTheme } from "@/hooks/contexts/theme.context";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkBox";
import DateTimePicker from "../ui/DateTimePicker";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import ModalUI from "../ui/modal";
import { RadioGroup, RadioGroupItem } from "../ui/RadioGroup";
import Text from "../ui/text";
import View from "../ui/view";

interface RecurrenceModalProps {
	isOpen: boolean;
	onClose: () => void;
	onApply: (recurrence: RecurrenceConfig) => void;
	templateDate: Dayjs | null;
	initialRecurrence?: RecurrenceConfig | null;
	previewContent?: React.ReactNode;
}
type EndCondition = "infinite" | "occurrences" | "endTime";

type RecurrenceType = "daily" | "weekly" | "monthly";

const DAYS_OF_WEEK = [
	{ value: DaysOfWeekEnum.Monday, labelKey: "calendar.days.long.monday" },
	{ value: DaysOfWeekEnum.Tuesday, labelKey: "calendar.days.long.tuesday" },
	{ value: DaysOfWeekEnum.Wednesday, labelKey: "calendar.days.long.wednesday" },
	{ value: DaysOfWeekEnum.Thursday, labelKey: "calendar.days.long.thursday" },
	{ value: DaysOfWeekEnum.Friday, labelKey: "calendar.days.long.friday" },
	{ value: DaysOfWeekEnum.Saturday, labelKey: "calendar.days.long.saturday" },
	{ value: DaysOfWeekEnum.Sunday, labelKey: "calendar.days.long.sunday" },
];

const getDayOfWeekFromDate = (date: Dayjs | null): DaysOfWeekEnum | null => {
	if (!date) return null;
	const daysMap = [
		DaysOfWeekEnum.Sunday,
		DaysOfWeekEnum.Monday,
		DaysOfWeekEnum.Tuesday,
		DaysOfWeekEnum.Wednesday,
		DaysOfWeekEnum.Thursday,
		DaysOfWeekEnum.Friday,
		DaysOfWeekEnum.Saturday,
	];
	return daysMap[date.day()];
};

const RecurrencesModal: React.FC<RecurrenceModalProps> = ({
	isOpen,
	onClose,
	onApply,
	templateDate,
	initialRecurrence,
	previewContent,
}) => {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>("daily");
	const [interval, setInterval] = useState<number>(1);
	const [endCondition, setEndCondition] = useState<EndCondition>("infinite");
	const [occurrences, setOccurrences] = useState<number>(5);
	const [endTime, setEndTime] = useState<Date>(() => {
		const date = new Date();
		date.setDate(date.getDate() + 7);
		return date;
	});
	const [selectedDaysOfWeek, setSelectedDaysOfWeek] = useState<
		DaysOfWeekEnum[]
	>([]);
	useEffect(() => {
		(async () => {
			if (!isOpen) return;
			if (initialRecurrence) {
				setRecurrenceType(
					initialRecurrence.period === "day"
						? "daily"
						: initialRecurrence.period === "week"
							? "weekly"
							: "monthly",
				);
				setInterval(initialRecurrence.interval);
				if (initialRecurrence.occurrences != null) {
					setEndCondition("occurrences");
					setOccurrences(initialRecurrence.occurrences);
				} else if (initialRecurrence.endTime != null) {
					setEndCondition("endTime");
					setEndTime(initialRecurrence.endTime);
				} else {
					setEndCondition("infinite");
				}
				setSelectedDaysOfWeek(
					initialRecurrence.daysOfWeekOption?.daysOfWeek ??
						(getDayOfWeekFromDate(templateDate)
							? [getDayOfWeekFromDate(templateDate)!]
							: []),
				);
			} else {
				setRecurrenceType("daily");
				setInterval(1);
				setEndCondition("infinite");
				setOccurrences(5);
				const templateDayOfWeek = getDayOfWeekFromDate(templateDate);
				setSelectedDaysOfWeek(templateDayOfWeek ? [templateDayOfWeek] : []);
			}
		})();
	}, [isOpen, templateDate, initialRecurrence]);
	if (!templateDate) return null;

	const handleDayOfWeekToggle = (day: DaysOfWeekEnum) => {
		setSelectedDaysOfWeek((prev) =>
			prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
		);
	};
	const handleApply = () => {
		const templateDayOfWeek = getDayOfWeekFromDate(templateDate);
		const recurrenceConfig: RecurrenceConfig = {
			interval,
			period:
				recurrenceType === "daily"
					? "day"
					: recurrenceType === "weekly"
						? "week"
						: "month",
			occurrences: endCondition === "occurrences" ? occurrences : undefined,
			endTime: endCondition === "endTime" ? (endTime ?? undefined) : undefined,
			...(recurrenceType === "weekly" && {
				daysOfWeekOption: {
					daysOfWeek:
						selectedDaysOfWeek.length > 0
							? selectedDaysOfWeek
							: templateDayOfWeek
								? [templateDayOfWeek]
								: [],
					shiftDaysOfWeek: templateDayOfWeek || DaysOfWeekEnum.Monday,
				},
			}),
		};
		onApply(recurrenceConfig);
		onClose();
	};

	const recurrenceOptions = [
		{
			value: "daily",
			label: t("screens.recurrenceModal.types.daily.label"),
			description: t("screens.recurrenceModal.types.daily.description"),
			icon: Calendar,
		},
		{
			value: "weekly",
			label: t("screens.recurrenceModal.types.weekly.label"),
			description: t("screens.recurrenceModal.types.weekly.description"),
			icon: Clock,
		},
		{
			value: "monthly",
			label: t("screens.recurrenceModal.types.monthly.label"),
			description: t("screens.recurrenceModal.types.monthly.description"),
			icon: Repeat,
		},
	];

	const unitLabel =
		recurrenceType === "daily"
			? t("screens.recurrenceModal.units.day")
			: recurrenceType === "weekly"
				? t("screens.recurrenceModal.units.week")
				: t("screens.recurrenceModal.units.month");

	return (
		<ModalUI visible={isOpen} onVisibleChange={onClose} mode="fullscreen">
			{/* Header */}
			<View surface="transparent" style={styles.header}>
				<View
					surface="transparent"
					style={[
						styles.headerIcon,
						{ backgroundColor: colors.primary + "20" },
					]}
				>
					<Repeat size={20} color={colors.primary} />
				</View>
				<View surface="transparent" style={styles.headerText}>
					<Text variant="subheading" style={styles.headerTitle}>
						{t("screens.recurrenceModal.title")}
					</Text>
					<Text variant="muted" style={styles.headerDescription}>
						{t("screens.recurrenceModal.description")}
					</Text>
				</View>
			</View>
			<KeyboardAvoidingView behavior={"padding"} style={{ flex: 1 }}>
				<ScrollView
					style={styles.scroll}
					contentContainerStyle={styles.scrollContent}
				>
					{previewContent && (
						<View
							surface="surface"
							style={[
								styles.previewBox,
								{ backgroundColor: colors.background },
							]}
						>
							{previewContent}
						</View>
					)}

					{/* Recurrence Type */}
					<View surface="transparent" style={styles.section}>
						<Label style={styles.sectionLabel}>
							{t("screens.recurrenceModal.selectType")}
						</Label>
						<RadioGroup
							value={recurrenceType}
							onValueChange={(value) =>
								setRecurrenceType(value as RecurrenceType)
							}
							style={styles.radioGroup}
						>
							{recurrenceOptions.map((option) => {
								const IconComponent = option.icon;
								return (
									<TouchableOpacity
										key={option.value}
										onPress={() =>
											setRecurrenceType(option.value as RecurrenceType)
										}
										style={[styles.radioRow, { borderColor: colors.border }]}
										activeOpacity={0.7}
									>
										<RadioGroupItem value={option.value} />
										<IconComponent size={16} color={colors.textMuted} />
										<View surface="transparent" style={styles.radioTextGroup}>
											<Text style={styles.radioLabel}>{option.label}</Text>
											<Text variant="muted" style={styles.radioDescription}>
												{option.description}
											</Text>
										</View>
									</TouchableOpacity>
								);
							})}
						</RadioGroup>
					</View>

					{/* Days of Week - Weekly only */}
					{recurrenceType === "weekly" && (
						<View surface="transparent" style={styles.section}>
							<Label style={styles.sectionLabel}>
								{t("screens.recurrenceModal.selectDays")}
							</Label>
							<View surface="transparent" style={styles.daysGrid}>
								{DAYS_OF_WEEK.map((day) => (
									<TouchableOpacity
										key={day.value}
										onPress={() => handleDayOfWeekToggle(day.value)}
										style={[styles.dayRow, { borderColor: colors.border }]}
										activeOpacity={0.7}
									>
										<Checkbox
											checked={selectedDaysOfWeek.includes(day.value)}
											onCheckedChange={() => handleDayOfWeekToggle(day.value)}
										/>
										<Text style={styles.dayLabel}>{t(day.labelKey)}</Text>
									</TouchableOpacity>
								))}
							</View>
							{selectedDaysOfWeek.length === 0 && (
								<Text style={[styles.warningText, { color: colors.warning }]}>
									{t("screens.recurrenceModal.selectAtLeastOneDay")}
								</Text>
							)}
						</View>
					)}

					{/* Interval */}
					<View surface="transparent" style={styles.section}>
						<Label style={styles.sectionLabel}>
							{t("screens.recurrenceModal.interval")}
						</Label>
						<View surface="transparent" style={styles.intervalRow}>
							<Text variant="default" style={styles.intervalText}>
								{t("screens.recurrenceModal.every")}
							</Text>
							<Input
								keyboardType="number-pad"
								value={interval === 0 ? "" : String(interval)}
								onChangeText={(text) =>
									setInterval(Math.max(0, parseInt(text) || 0))
								}
								containerStyle={{ width: 80, flexShrink: 0 }}
								style={{ textAlign: "center" }}
							/>
							<Text
								variant="default"
								style={[styles.intervalText, { flexShrink: 0 }]}
							>
								{unitLabel}
							</Text>
						</View>
					</View>

					{/* End Condition */}
					<View surface="transparent" style={styles.section}>
						<Label style={styles.sectionLabel}>
							{t("screens.recurrenceEndCondition.label")}
						</Label>
						<RadioGroup
							value={endCondition}
							onValueChange={(v) => setEndCondition(v as EndCondition)}
							style={styles.radioGroup}
						>
							{/* Infinite */}
							<TouchableOpacity
								onPress={() => setEndCondition("infinite")}
								style={[styles.radioRow, { borderColor: colors.border }]}
								activeOpacity={0.7}
							>
								<RadioGroupItem value="infinite" />
								<View surface="transparent" style={styles.radioTextGroup}>
									<Text style={styles.radioLabel}>
										{t("screens.recurrenceEndCondition.infinite")}
									</Text>
									<Text variant="muted" style={styles.radioDescription}>
										{t("screens.recurrenceEndCondition.infiniteDescription")}
									</Text>
								</View>
							</TouchableOpacity>

							{/* Occurrences */}
							<TouchableOpacity
								onPress={() => setEndCondition("occurrences")}
								style={[styles.radioRow, { borderColor: colors.border }]}
								activeOpacity={0.7}
							>
								<RadioGroupItem value="occurrences" />
								<View surface="transparent" style={styles.radioTextGroup}>
									<Text style={styles.radioLabel}>
										{t("screens.recurrenceEndCondition.occurrences")}
									</Text>
									{endCondition === "occurrences" && (
										<View surface="transparent" style={{ marginTop: 8 }}>
											<Input
												keyboardType="number-pad"
												value={occurrences === 0 ? "" : String(occurrences)}
												onChangeText={(text) =>
													setOccurrences(parseInt(text) || 0)
												}
											/>
										</View>
									)}
								</View>
							</TouchableOpacity>

							{/* End Date */}
							<TouchableOpacity
								onPress={() => setEndCondition("endTime")}
								style={[styles.radioRow, { borderColor: colors.border }]}
								activeOpacity={0.7}
							>
								<RadioGroupItem value="endTime" />
								<View surface="transparent" style={styles.radioTextGroup}>
									<Text style={styles.radioLabel}>
										{t("screens.recurrenceEndCondition.endTime")}
									</Text>
									{endCondition === "endTime" && (
										<View surface="transparent" style={{ marginTop: 8 }}>
											<DateTimePicker
												mode="date"
												value={endTime}
												onChange={(d) => setEndTime(d)}
											/>
										</View>
									)}
								</View>
							</TouchableOpacity>
						</RadioGroup>
					</View>

					{/* Summary */}
					<View
						surface="transparent"
						style={[
							styles.previewBlue,
							{
								backgroundColor: colors.primary + "15",
								borderColor: colors.primary + "30",
							},
						]}
					>
						<Text style={[styles.previewBlueTitle, { color: colors.primary }]}>
							{t("screens.recurrenceModal.preview.title")}
						</Text>
						<Text style={[styles.previewBlueText, { color: colors.primary }]}>
							{t("screens.recurrenceModal.preview.repeats")}{" "}
							{endCondition === "occurrences" && (
								<>
									<Text style={styles.bold}>
										{t("screens.recurrenceModal.preview.times", {
											count: occurrences,
										})}
									</Text>
									{", "}
								</>
							)}
							{endCondition === "endTime" && endTime && (
								<>
									<Text style={styles.bold}>
										{t("screens.recurrenceModal.preview.until")}{" "}
										{dayjs(endTime).format("DD/MM/YYYY")}
									</Text>
									{", "}
								</>
							)}
							{endCondition === "infinite" && (
								<>
									<Text style={styles.bold}>
										{t("screens.recurrenceEndCondition.infinite").toLowerCase()}
									</Text>
									{", "}
								</>
							)}
							{t("screens.recurrenceModal.preview.repeating")}{" "}
							{recurrenceType === "daily" &&
								t("screens.recurrenceModal.preview.everyDays", { interval })}
							{recurrenceType === "weekly" &&
								t("screens.recurrenceModal.preview.everyWeeks", { interval }) +
									(selectedDaysOfWeek.length > 0
										? ` ${t("screens.recurrenceModal.preview.on")} ` +
											selectedDaysOfWeek
												.map((day) => {
													const matched = DAYS_OF_WEEK.find(
														(d) => d.value === day,
													);
													return matched ? t(matched.labelKey) : "";
												})
												.join(", ")
										: "")}
							{recurrenceType === "monthly" &&
								t("screens.recurrenceModal.preview.everyMonths", { interval })}
						</Text>
					</View>
				</ScrollView>
				{/* Footer */}
			</KeyboardAvoidingView>
			<View surface="transparent" style={styles.footer}>
				<Button variant="outline" onPress={onClose} style={styles.footerBtn}>
					{t("screens.recurrenceModal.cancel")}
				</Button>
				<Button
					onPress={handleApply}
					style={styles.footerBtn}
					disabled={
						(recurrenceType === "weekly" && selectedDaysOfWeek.length === 0) ||
						(endCondition === "endTime" && !endTime) ||
						interval === 0 ||
						(endCondition === "occurrences" && occurrences === 0)
					}
				>
					{t("screens.recurrenceModal.apply")}
				</Button>
			</View>
		</ModalUI>
	);
};

// styles unchanged

const styles = StyleSheet.create({
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingHorizontal: 16,
		paddingVertical: 12,
	},
	headerIcon: {
		padding: 8,
		borderRadius: 8,
	},
	headerText: {
		flex: 1,
	},
	headerTitle: {
		fontSize: 18,
		fontWeight: "600",
	},
	headerDescription: {
		fontSize: 13,
		marginTop: 2,
	},
	scroll: {
		flex: 1,
	},
	scrollContent: {
		paddingHorizontal: 16,
		paddingBottom: 8,
		gap: 16,
	},
	previewBox: {
		borderRadius: 8,
		padding: 16,
		gap: 4,
	},
	previewTitle: {
		fontWeight: "500",
		marginBottom: 4,
	},
	previewText: {
		fontSize: 13,
	},
	bold: {
		fontWeight: "600",
	},
	section: {
		gap: 8,
	},
	sectionLabel: {
		fontSize: 14,
		fontWeight: "500",
	},
	radioGroup: {
		gap: 8,
	},
	radioRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		padding: 12,
		borderWidth: 1,
		borderRadius: 8,
	},
	radioTextGroup: {
		flex: 1,
	},
	radioLabel: {
		fontSize: 14,
		fontWeight: "500",
	},
	radioDescription: {
		fontSize: 12,
	},
	daysGrid: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 8,
	},
	dayRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		padding: 12,
		borderWidth: 1,
		borderRadius: 8,
		width: "48%",
	},
	dayLabel: {
		fontSize: 14,
		fontWeight: "500",
		flex: 1,
	},
	warningText: {
		fontSize: 12,
		marginTop: 4,
	},
	intervalRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	intervalInput: {
		width: 80,
		textAlign: "center",
	},
	intervalText: {
		fontSize: 14,
	},
	hintText: {
		fontSize: 12,
		marginTop: 2,
	},
	previewBlue: {
		borderWidth: 1,
		borderRadius: 8,
		padding: 16,
		gap: 4,
	},
	previewBlueTitle: {
		fontWeight: "500",
		marginBottom: 4,
	},
	previewBlueText: {
		fontSize: 13,
	},
	footer: {
		flexDirection: "row",
		gap: 12,
		paddingHorizontal: 16,
		paddingVertical: 12,
	},
	footerBtn: {
		flex: 1,
	},
});

export default RecurrencesModal;
