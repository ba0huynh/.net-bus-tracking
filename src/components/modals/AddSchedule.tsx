import dayjs, { type Dayjs } from "dayjs";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity } from "react-native";
import type { RecurrenceRule } from "@/common/types/recurence.type";
import RecurrenceSelectSection from "@/components/recurrence-select-section";
import { useAuth } from "@/features/auth/hooks/auth.context";
import {
	addSchedule,
	moveSchedule,
} from "@/features/availability/schedule.keys";
import type { ScheduleType } from "@/features/availability/schedule.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import BottomSheet from "../bottom-sheet";
import { Checkbox } from "../ui/checkBox";
import DateTimePicker from "../ui/DateTimePicker";
import Text from "../ui/text";
import View from "../ui/view";

interface AddScheduleModalProps {
	visible: boolean;
	onVisibleChange: (visible: boolean) => void;
	initialStartDate?: Dayjs;
	initialEndDate?: Dayjs;
	selectedSchedule: ScheduleType | null;
}

const AddScheduleModal = ({
	visible,
	onVisibleChange,
	initialStartDate,
	initialEndDate,
	selectedSchedule,
}: AddScheduleModalProps) => {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const styles = makeStyles(colors);
	const { auth } = useAuth().state;

	const [isLoading, setIsLoading] = useState(false);
	const [recurrenceRule, setRecurrenceRule] = useState<RecurrenceRule>();
	const [isFullDay, setIsFullDay] = useState(false);
	const [startDate, setStartDate] = useState<Dayjs>(
		initialStartDate || dayjs(),
	);
	const [endDate, setEndDate] = useState<Dayjs>(
		initialEndDate || dayjs().add(1, "hour"),
	);

	useEffect(() => {
		if (visible) {
			if (initialStartDate) setStartDate(initialStartDate);
			if (initialEndDate) setEndDate(initialEndDate);
			else if (initialStartDate) setEndDate(initialStartDate.add(1, "hour"));
			setRecurrenceRule(undefined);
			setIsFullDay(false);
		}
	}, [visible, initialStartDate, initialEndDate]);

	/**
	 * Midnight to midnight on the start date's day.
	 *
	 * The end is the *next* day's start rather than 23:59: availability is a
	 * half-open range, and ending a minute early leaves a gap a shift could fall
	 * into. The server merges adjacent windows, so two consecutive full days
	 * become one unbroken stretch.
	 */
	const applyFullDay = (date: Dayjs) => {
		const dayStart = date.startOf("day");
		setStartDate(dayStart);
		setEndDate(dayStart.add(1, "day"));
	};

	const handleFullDayChange = (checked: boolean) => {
		setIsFullDay(checked);
		if (checked) applyFullDay(startDate);
	};

	const handleStartDateChange = (selected: Date) => {
		const next = dayjs(selected);
		if (isFullDay) return applyFullDay(next);
		setStartDate(next);
	};

	/**
	 * Hands the window to the server and lets it say what changed.
	 *
	 * Both paths used to work out which existing schedules the new one overlapped
	 * and strip them from the list first, guessing at a merge the server then did
	 * for real — two implementations of one rule, and the client's had no way to
	 * know about rows it had not loaded. The cached list now takes the `created`
	 * and `deletedIds` that come back instead.
	 *
	 * The edit path also sends the times from the pickers. It used to re-send the
	 * schedule's existing times, so editing one never actually moved it.
	 */
	const handleSave = async () => {
		if (!auth) return;
		setIsLoading(true);
		try {
			if (selectedSchedule) {
				await moveSchedule({
					scheduleId: selectedSchedule.id,
					startTime: startDate,
					endTime: endDate,
					token: auth.session.token,
				});
			} else {
				await addSchedule({
					startTime: startDate,
					endTime: endDate,
					token: auth.session.token,
					recurrenceRule,
				});
			}
			onVisibleChange(false);
		} catch (e) {
			// Kept visible with the values still in it, so a failed save is not a
			// silently discarded one.
			console.error("Failed to save schedule:", e);
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<>
			<BottomSheet visible={visible} onDismiss={() => onVisibleChange(false)}>
				{/* Transparent so the sheet's own background runs unbroken from the
            rounded top edge down. An opaque panel here would start below the
            sheet's 12pt of top padding and show as a band of a second colour
            under the curve. */}
				<View surface="transparent" style={styles.container}>
					<Text variant="heading" style={styles.title}>
						{t("screens.availability.addScheduleTitle")}
					</Text>

					<TouchableOpacity
						style={styles.fullDayRow}
						onPress={() => handleFullDayChange(!isFullDay)}
						activeOpacity={0.7}
					>
						<Checkbox
							checked={isFullDay}
							onCheckedChange={handleFullDayChange}
						/>
						<Text style={styles.fullDayLabel}>
							{t("screens.availability.fullDay")}
						</Text>
					</TouchableOpacity>

					{/* One date, or a start and an end. A full day has no times to
              choose — they are midnight to midnight by definition. */}
					{isFullDay ? (
						<View surface="transparent" style={styles.section}>
							<Text variant="default" style={styles.label}>
								{t("screens.availability.date")}
							</Text>
							<DateTimePicker
								value={startDate.toDate()}
								mode="date"
								minimumDate={null}
								onChange={handleStartDateChange}
								containerStyle={styles.pickerControl}
								textStyle={styles.pickerText}
							/>
						</View>
					) : (
						<>
							{/* Start */}
							<View surface="transparent" style={styles.section}>
								<Text variant="default" style={styles.label}>
									{t("screens.availability.start")}
								</Text>
								<View surface="transparent" style={styles.pickerRow}>
									{/* `flex` sits on this wrapper, not on the picker: the shared
                      component's own Pressable is what lays out in the row, and
                      `containerStyle` reaches the View inside it. */}
									<View surface="transparent" style={styles.pickerSlot}>
										<DateTimePicker
											value={startDate.toDate()}
											mode="date"
											// Null, not the component's "today onwards" default:
											// editing a schedule that already started would otherwise
											// be clamped forward to today.
											minimumDate={null}
											onChange={handleStartDateChange}
											containerStyle={styles.pickerControl}
											textStyle={styles.pickerText}
										/>
									</View>
									<View surface="transparent" style={styles.pickerSlot}>
										<DateTimePicker
											value={startDate.toDate()}
											mode="time"
											onChange={(selectedDate) =>
												setStartDate(dayjs(selectedDate))
											}
											containerStyle={styles.pickerControl}
											textStyle={styles.pickerText}
										/>
									</View>
								</View>
							</View>

							{/* End */}
							<View surface="transparent" style={styles.section}>
								<Text variant="default" style={styles.label}>
									{t("screens.availability.end")}
								</Text>
								<View surface="transparent" style={styles.pickerRow}>
									<View surface="transparent" style={styles.pickerSlot}>
										<DateTimePicker
											value={endDate.toDate()}
											mode="date"
											minimumDate={null}
											onChange={(selectedDate) =>
												setEndDate(dayjs(selectedDate))
											}
											containerStyle={styles.pickerControl}
											textStyle={styles.pickerText}
										/>
									</View>
									<View surface="transparent" style={styles.pickerSlot}>
										<DateTimePicker
											value={endDate.toDate()}
											mode="time"
											onChange={(selectedDate) =>
												setEndDate(dayjs(selectedDate))
											}
											containerStyle={styles.pickerControl}
											textStyle={styles.pickerText}
										/>
									</View>
								</View>
							</View>
						</>
					)}

					{/* Recurrence — the same trigger + form the shift screens use, so a
              repeating availability window is described exactly like a
              repeating shift, and the rule reaches the API in the shape the
              server prefers. */}
					{!selectedSchedule && (
						<View surface="transparent" style={styles.recurrenceSection}>
							<RecurrenceSelectSection
								initialValue={recurrenceRule}
								date={startDate.toDate()}
								onSave={setRecurrenceRule}
								onDelete={() => setRecurrenceRule(undefined)}
							/>
						</View>
					)}

					<View surface="transparent" style={styles.buttonContainer}>
						<TouchableOpacity
							style={styles.cancelButton}
							onPress={() => onVisibleChange(false)}
							disabled={isLoading}
						>
							<Text style={styles.cancelButtonText}>
								{t("screens.availability.cancel")}
							</Text>
						</TouchableOpacity>
						<TouchableOpacity
							style={[styles.saveButton, isLoading && styles.saveButtonLoading]}
							onPress={handleSave}
							disabled={isLoading}
						>
							<Text style={styles.saveButtonText}>
								{isLoading
									? t("screens.availability.saving")
									: t("screens.availability.save")}
							</Text>
						</TouchableOpacity>
					</View>
				</View>
			</BottomSheet>
		</>
	);
};

export default AddScheduleModal;

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"]) =>
	StyleSheet.create({
		container: {
			width: "100%",
			padding: 20,
		},
		title: {
			fontSize: 20,
			marginBottom: 24,
			textAlign: "center",
		},
		section: {
			marginBottom: 20,
		},
		fullDayRow: {
			flexDirection: "row",
			alignItems: "center",
			gap: 10,
			marginBottom: 20,
		},
		fullDayLabel: {
			fontSize: 14,
			fontWeight: "600",
		},
		label: {
			fontSize: 14,
			fontWeight: "600",
			marginBottom: 8,
		},
		pickerRow: {
			flexDirection: "row",
			gap: 12,
		},
		pickerSlot: {
			flex: 1,
		},
		pickerControl: {
			backgroundColor: colors.surface,
			paddingVertical: 14,
			paddingHorizontal: 16,
			borderRadius: 10,
			borderColor: colors.border,
			justifyContent: "center",
		},
		pickerText: {
			fontSize: 15,
			color: colors.text,
			fontWeight: "500",
		},
		// The shared section brings its own row layout; this only keeps it off the
		// buttons below, the way the old toggle's margin did.
		recurrenceSection: {
			marginBottom: 20,
		},
		buttonContainer: {
			flexDirection: "row",
			gap: 12,
			marginTop: 4,
		},
		cancelButton: {
			flex: 1,
			paddingVertical: 14,
			alignItems: "center",
			borderRadius: 10,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
		},
		cancelButtonText: {
			fontSize: 16,
			color: colors.textMuted,
			fontWeight: "600",
		},
		saveButton: {
			flex: 1,
			paddingVertical: 14,
			alignItems: "center",
			backgroundColor: colors.primary,
			borderRadius: 10,
		},
		saveButtonLoading: {
			opacity: 0.5,
		},
		saveButtonText: {
			fontSize: 16,
			color: "#FFFFFF",
			fontWeight: "600",
		},
	});
