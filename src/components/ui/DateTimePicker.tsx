import RNDateTimePicker from "@react-native-community/datetimepicker";
import { Calendar, Clock } from "lucide-react-native";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	type TextStyle,
	type ViewStyle,
} from "react-native";
import MonthViewCalendar from "@/components/MonthViewCalendar";
import { useTheme } from "@/hooks/contexts/theme.context";
import DateServices from "@/services/date.service";
import ModalUI from "./modal";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import Text from "./text";
import View from "./view";

const IosPickerModal = ({
	visible,
	label,
	onCancel,
	onDone,
	children,
}: {
	visible: boolean;
	label: string;
	onCancel: () => void;
	onDone: () => void;
	children: React.ReactNode;
}) => {
	const { colors } = useTheme();
	const { t } = useTranslation();

	return (
		<ModalUI
			visible={visible}
			onVisibleChange={(v) => {
				if (!v) onCancel();
			}}
			mode="popup"
		>
			{/* Title */}
			<Text style={[styles.iosLabel, { color: colors.textMuted }]}>
				{label}
			</Text>

			{/* Picker */}
			{children}

			{/* Buttons */}
			<View surface="transparent" style={styles.iosActions}>
				<Pressable
					onPress={onCancel}
					style={({ pressed }) => [
						styles.iosBtn,
						styles.iosBtnCancel,
						{
							backgroundColor: colors.background,
							borderColor: colors.border,
						},
						pressed && styles.pressed,
					]}
				>
					<Text style={[styles.iosBtnText, { color: colors.text }]}>
						{t("common.cancel")}
					</Text>
				</Pressable>
				<Pressable
					onPress={onDone}
					style={({ pressed }) => [
						styles.iosBtn,
						styles.iosBtnConfirm,
						pressed && styles.pressed,
					]}
				>
					<Text style={[styles.iosBtnText, { color: "#fff" }]}>
						{t("common.save")}
					</Text>
				</Pressable>
			</View>
		</ModalUI>
	);
};

export const formatTime24 = (d: Date | null): string => {
	if (!d || isNaN(d.getTime())) return "";
	const hours = String(d.getHours()).padStart(2, "0");
	const minutes = String(d.getMinutes()).padStart(2, "0");
	return `${hours}:${minutes}`;
};

export const formatDateDisplay = (d: Date | null): string => {
	if (!d || isNaN(d.getTime())) return "";
	return DateServices.format({
		date: d,
		formatOptions: { day: "2-digit", month: "2-digit", year: "numeric" },
	});
};

const ITEM_HEIGHT = 34;

const WebTimePicker24 = ({
	value,
	onChange,
	onClose,
}: {
	value: Date;
	onChange: (d: Date) => void;
	onClose?: () => void;
}) => {
	const { colors } = useTheme();
	const { t } = useTranslation();

	const hours = value.getHours();
	const minutes = value.getMinutes();

	const hourScrollRef = useRef<any>(null);
	const minuteScrollRef = useRef<any>(null);

	useEffect(() => {
		const scrollToItem = (ref: any, val: number) => {
			const y = Math.max(0, (val - 2) * ITEM_HEIGHT);
			if (!ref.current) return;
			if (typeof ref.current.scrollTo === "function") {
				ref.current.scrollTo({ y, animated: false });
			} else if (ref.current.scrollTop !== undefined) {
				ref.current.scrollTop = y;
			}
		};

		const timer = setTimeout(() => {
			scrollToItem(hourScrollRef, hours);
			scrollToItem(minuteScrollRef, minutes);
		}, 40);

		return () => clearTimeout(timer);
	}, []);

	const handleSelectHour = (h: number) => {
		const next = new Date(value);
		next.setHours(h);
		onChange(next);
	};

	const handleSelectMinute = (m: number) => {
		const next = new Date(value);
		next.setMinutes(m);
		onChange(next);
	};

	const hoursList = Array.from({ length: 24 }, (_, i) => i);
	const minutesList = Array.from({ length: 60 }, (_, i) => i);

	return (
		<View surface="transparent" style={pickerStyles.container}>
			{/* Header Display */}
			<View
				surface="transparent"
				style={[pickerStyles.header, { borderBottomColor: colors.border }]}
			>
				<Text style={[pickerStyles.timeDisplay, { color: colors.text }]}>
					{String(hours).padStart(2, "0")} : {String(minutes).padStart(2, "0")}
				</Text>
			</View>

			{/* 2 columns: Hour and Minute */}
			<View surface="transparent" style={pickerStyles.columnsRow}>
				{/* Hours */}
				<View surface="transparent" style={pickerStyles.column}>
					<Text style={[pickerStyles.colHeader, { color: colors.textMuted }]}>
						{t("components.dateTimePicker.hour", "Giờ")}
					</Text>
					<ScrollView
						ref={hourScrollRef}
						style={[pickerStyles.list, { borderColor: colors.border }]}
						contentContainerStyle={pickerStyles.listContent}
						showsVerticalScrollIndicator={false}
					>
						{hoursList.map((h) => {
							const isSelected = h === hours;
							return (
								<Pressable
									key={h}
									onPress={() => handleSelectHour(h)}
									style={({ pressed }) => [
										pickerStyles.item,
										isSelected && { backgroundColor: colors.primary },
										pressed && { opacity: 0.8 },
									]}
								>
									<Text
										style={[
											pickerStyles.itemText,
											{ color: isSelected ? "#FFFFFF" : colors.text },
											isSelected && pickerStyles.itemTextSelected,
										]}
									>
										{String(h).padStart(2, "0")}
									</Text>
								</Pressable>
							);
						})}
					</ScrollView>
				</View>

				{/* Minutes */}
				<View surface="transparent" style={pickerStyles.column}>
					<Text style={[pickerStyles.colHeader, { color: colors.textMuted }]}>
						{t("components.dateTimePicker.minute", "Phút")}
					</Text>
					<ScrollView
						ref={minuteScrollRef}
						style={[pickerStyles.list, { borderColor: colors.border }]}
						contentContainerStyle={pickerStyles.listContent}
						showsVerticalScrollIndicator={false}
					>
						{minutesList.map((m) => {
							const isSelected = m === minutes;
							return (
								<Pressable
									key={m}
									onPress={() => handleSelectMinute(m)}
									style={({ pressed }) => [
										pickerStyles.item,
										isSelected && { backgroundColor: colors.primary },
										pressed && { opacity: 0.8 },
									]}
								>
									<Text
										style={[
											pickerStyles.itemText,
											{ color: isSelected ? "#FFFFFF" : colors.text },
											isSelected && pickerStyles.itemTextSelected,
										]}
									>
										{String(m).padStart(2, "0")}
									</Text>
								</Pressable>
							);
						})}
					</ScrollView>
				</View>
			</View>

			{/* Done button */}
			{onClose && (
				<Pressable
					onPress={onClose}
					style={({ pressed }) => [
						pickerStyles.doneBtn,
						{ backgroundColor: colors.primary },
						pressed && { opacity: 0.85 },
					]}
				>
					<Text style={pickerStyles.doneBtnText}>
						{t("common.save", "Xong")}
					</Text>
				</Pressable>
			)}
		</View>
	);
};

const DateTimePicker = ({
	value,
	mode,
	textStyle,
	containerStyle,
	onChange,
	minimumDate,
	maximumDate,
	placeholder,
}: {
	value: Date | null;
	onChange: (d: Date) => void;
	mode: "date" | "time" | "datetime";
	containerStyle?: ViewStyle;
	textStyle?: TextStyle;
	/** Omit for "today onwards" (the default); pass null to allow past dates. */
	minimumDate?: Date | null;
	maximumDate?: Date | null;
	placeholder?: string;
}) => {
	const { t, i18n } = useTranslation();
	const { colors } = useTheme();
	const [showDatePicker, setShowDatePicker] = useState(false);
	const [showTimePicker, setShowTimePicker] = useState(false);
	const [iosDateTemp, setIosDateTemp] = useState<Date | null>(null);
	const [iosTimeTemp, setIosTimeTemp] = useState<Date | null>(null);

	const isDatetime = mode === "datetime";
	const isIos = Platform.OS === "ios";
	const isWeb = Platform.OS === "web";

	// ── Web Rendering: Popover with Mobile Input Style ─────
	if (isWeb) {
		if (mode === "date") {
			return (
				<Popover open={showDatePicker} onOpenChange={setShowDatePicker}>
					<PopoverTrigger style={styles.pressable}>
						<View
							surface="background"
							style={[
								styles.container,
								{ borderColor: colors.border },
								containerStyle,
							]}
						>
							<Calendar size={16} color={colors.textMuted} />
							<Text
								style={[
									styles.dateTimeText,
									{ color: value ? colors.text : colors.textMuted },
									textStyle,
								]}
							>
								{value
									? formatDateDisplay(value)
									: (placeholder ?? t("components.dateTimePicker.selectDate"))}
							</Text>
						</View>
					</PopoverTrigger>
					<PopoverContent
						align="start"
						side="bottom"
						style={styles.calendarPopover}
					>
						<MonthViewCalendar
							initialDate={value ?? undefined}
							minDate={
								minimumDate === undefined
									? new Date()
									: (minimumDate ?? undefined)
							}
							maxDate={maximumDate ?? undefined}
							markShifts={false}
							flat
							onDateSelect={(date) => {
								const next = new Date(value ?? new Date());
								next.setFullYear(
									date.getFullYear(),
									date.getMonth(),
									date.getDate(),
								);
								onChange(next);
								setShowDatePicker(false);
							}}
						/>
					</PopoverContent>
				</Popover>
			);
		}

		if (mode === "time") {
			return (
				<Popover open={showTimePicker} onOpenChange={setShowTimePicker}>
					<PopoverTrigger style={styles.pressable}>
						<View
							surface="background"
							style={[
								styles.container,
								{ borderColor: colors.border },
								containerStyle,
							]}
						>
							<Clock size={16} color={colors.textMuted} />
							<Text
								style={[
									styles.dateTimeText,
									{ color: value ? colors.text : colors.textMuted },
									textStyle,
								]}
							>
								{value
									? formatTime24(value)
									: (placeholder ?? t("components.dateTimePicker.selectTime"))}
							</Text>
						</View>
					</PopoverTrigger>
					<PopoverContent
						align="start"
						side="bottom"
						style={styles.timePopover}
					>
						<WebTimePicker24
							value={value ?? new Date()}
							onChange={onChange}
							onClose={() => setShowTimePicker(false)}
						/>
					</PopoverContent>
				</Popover>
			);
		}

		if (isDatetime) {
			return (
				<View
					surface="background"
					style={[
						styles.datetimeWrapper,
						{ borderColor: colors.border },
						containerStyle,
					]}
				>
					<Popover open={showDatePicker} onOpenChange={setShowDatePicker}>
						<PopoverTrigger style={{ flex: 3 }}>
							<View style={[styles.datetimePill, styles.datePill]}>
								<Calendar size={14} color={colors.textMuted} />
								<Text
									style={[
										styles.dateTimeText,
										{ color: value ? colors.text : colors.textMuted },
										textStyle,
									]}
								>
									{value
										? formatDateDisplay(value)
										: t("components.dateTimePicker.date")}
								</Text>
							</View>
						</PopoverTrigger>
						<PopoverContent
							align="start"
							side="bottom"
							style={styles.calendarPopover}
						>
							<MonthViewCalendar
								initialDate={value ?? undefined}
								minDate={
									minimumDate === undefined
										? new Date()
										: (minimumDate ?? undefined)
								}
								maxDate={maximumDate ?? undefined}
								markShifts={false}
								flat
								onDateSelect={(date) => {
									const next = new Date(value ?? new Date());
									next.setFullYear(
										date.getFullYear(),
										date.getMonth(),
										date.getDate(),
									);
									onChange(next);
									setShowDatePicker(false);
								}}
							/>
						</PopoverContent>
					</Popover>

					<View
						surface="transparent"
						style={[styles.separator, { backgroundColor: colors.border }]}
					/>

					<Popover open={showTimePicker} onOpenChange={setShowTimePicker}>
						<PopoverTrigger style={{ flex: 2 }}>
							<View style={[styles.datetimePill, styles.timePill]}>
								<Clock size={14} color={colors.textMuted} />
								<Text
									style={[
										styles.dateTimeText,
										{ color: value ? colors.text : colors.textMuted },
										textStyle,
									]}
								>
									{value
										? formatTime24(value)
										: t("components.dateTimePicker.time")}
								</Text>
							</View>
						</PopoverTrigger>
						<PopoverContent
							align="start"
							side="bottom"
							style={styles.timePopover}
						>
							<WebTimePicker24
								value={value ?? new Date()}
								onChange={onChange}
								onClose={() => setShowTimePicker(false)}
							/>
						</PopoverContent>
					</Popover>
				</View>
			);
		}
	}

	// ── Mobile Date handlers ────────────────────────────────
	const handleDateChange = (_: unknown, date?: Date) => {
		if (!date) return;
		if (isIos) {
			setIosDateTemp(date);
		} else {
			setShowDatePicker(false);
			if (isDatetime) {
				const merged = new Date(value || date);
				merged.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
				setShowTimePicker(true);
				onChange(merged);
			} else {
				onChange(date);
			}
		}
	};

	const handleIosDateDone = () => {
		const date = iosDateTemp || value || new Date();
		setShowDatePicker(false);
		setIosDateTemp(null);
		if (isDatetime) {
			const merged = new Date(value || date);
			merged.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
			onChange(merged);
			setShowTimePicker(true);
		} else {
			onChange(date);
		}
	};

	const handleIosDateCancel = () => {
		setShowDatePicker(false);
		setIosDateTemp(null);
	};

	// ── Mobile Time handlers ────────────────────────────────
	const handleTimeChange = (_: unknown, date?: Date) => {
		if (!date) return;
		if (isIos) {
			setIosTimeTemp(date);
		} else {
			setShowTimePicker(false);
			onChange(date);
		}
	};

	const handleIosTimeDone = () => {
		setShowTimePicker(false);
		if (iosTimeTemp) onChange(iosTimeTemp);
		setIosTimeTemp(null);
	};

	const handleIosTimeCancel = () => {
		setShowTimePicker(false);
		setIosTimeTemp(null);
	};

	// ── Shared mobile picker nodes ──────────────────────────
	const datePickerNode = (
		<RNDateTimePicker
			onDismiss={() => setShowDatePicker(false)}
			mode="date"
			display={isIos ? "spinner" : "default"}
			minimumDate={
				minimumDate === undefined ? new Date() : (minimumDate ?? undefined)
			}
			maximumDate={maximumDate ?? undefined}
			value={iosDateTemp || value || new Date()}
			onValueChange={handleDateChange}
			locale={i18n.language}
			textColor={colors.text}
		/>
	);

	const timePickerNode = (
		<RNDateTimePicker
			mode="time"
			is24Hour={true}
			onDismiss={() => setShowTimePicker(false)}
			display={isIos ? "spinner" : "default"}
			value={iosTimeTemp || value || new Date()}
			onValueChange={handleTimeChange}
			textColor={colors.text}
		/>
	);

	return (
		<>
			{/* ── date-only ──────────────────────────────────────── */}
			{mode === "date" && (
				<Pressable
					onPress={() => setShowDatePicker(true)}
					style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}
				>
					<View
						surface="background"
						style={[
							styles.container,
							{ borderColor: colors.border },
							containerStyle,
						]}
					>
						<Calendar size={16} color={colors.textMuted} />
						<Text
							style={[
								styles.dateTimeText,
								{ color: value ? colors.text : colors.textMuted },
								textStyle,
							]}
						>
							{value
								? formatDateDisplay(value)
								: (placeholder ?? t("components.dateTimePicker.selectDate"))}
						</Text>
					</View>
				</Pressable>
			)}

			{/* ── time-only ──────────────────────────────────────── */}
			{mode === "time" && (
				<Pressable
					onPress={() => setShowTimePicker(true)}
					style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}
				>
					<View
						surface="background"
						style={[
							styles.container,
							{ borderColor: colors.border },
							containerStyle,
						]}
					>
						<Clock size={16} color={colors.textMuted} />
						<Text
							style={[
								styles.dateTimeText,
								{ color: value ? colors.text : colors.textMuted },
								textStyle,
							]}
						>
							{value
								? formatTime24(value)
								: t("components.dateTimePicker.selectTime")}
						</Text>
					</View>
				</Pressable>
			)}

			{/* ── datetime ───────────────────────────────────────── */}
			{isDatetime && (
				<View
					surface="background"
					style={[
						styles.datetimeWrapper,
						{ borderColor: colors.border },
						containerStyle,
					]}
				>
					<Pressable
						onPress={() => setShowDatePicker(true)}
						style={({ pressed }) => [
							styles.datetimePill,
							styles.datePill,
							pressed && styles.pressed,
						]}
					>
						<Calendar size={14} color={colors.textMuted} />
						<Text
							style={[
								styles.dateTimeText,
								{ color: value ? colors.text : colors.textMuted },
								textStyle,
							]}
						>
							{value
								? formatDateDisplay(value)
								: t("components.dateTimePicker.date")}
						</Text>
					</Pressable>

					<View
						surface="transparent"
						style={[styles.separator, { backgroundColor: colors.border }]}
					/>

					<Pressable
						onPress={() => setShowTimePicker(true)}
						style={({ pressed }) => [
							styles.datetimePill,
							styles.timePill,
							pressed && styles.pressed,
						]}
					>
						<Clock size={14} color={colors.textMuted} />
						<Text
							style={[
								styles.dateTimeText,
								{ color: value ? colors.text : colors.textMuted },
								textStyle,
							]}
						>
							{value
								? formatTime24(value)
								: t("components.dateTimePicker.time")}
						</Text>
					</Pressable>
				</View>
			)}

			{/* ── Android: inline pickers ─────────────────────────── */}
			{showDatePicker && !isIos && !isWeb && datePickerNode}
			{showTimePicker && !isIos && !isWeb && timePickerNode}

			{/* ── iOS: modal pickers ──────────────────────────────── */}
			{isIos && (
				<>
					<IosPickerModal
						visible={showDatePicker}
						label={t("components.dateTimePicker.selectDate")}
						onCancel={handleIosDateCancel}
						onDone={handleIosDateDone}
					>
						{datePickerNode}
					</IosPickerModal>

					<IosPickerModal
						visible={showTimePicker}
						label={t("components.dateTimePicker.selectTime")}
						onCancel={handleIosTimeCancel}
						onDone={handleIosTimeDone}
					>
						{timePickerNode}
					</IosPickerModal>
				</>
			)}
		</>
	);
};

export default DateTimePicker;

const pickerStyles = StyleSheet.create({
	container: {
		padding: 12,
		alignItems: "stretch",
	},
	header: {
		alignItems: "center",
		justifyContent: "center",
		paddingBottom: 10,
		borderBottomWidth: StyleSheet.hairlineWidth,
		marginBottom: 8,
	},
	timeDisplay: {
		fontSize: 22,
		fontWeight: "700",
		letterSpacing: 2,
		fontVariant: ["tabular-nums"],
	},
	columnsRow: {
		flexDirection: "row",
		gap: 12,
		justifyContent: "center",
	},
	column: {
		flex: 1,
		alignItems: "stretch",
	},
	colHeader: {
		fontSize: 12,
		fontWeight: "600",
		textAlign: "center",
		marginBottom: 6,
		textTransform: "uppercase",
		letterSpacing: 0.5,
	},
	list: {
		height: 204,
		borderWidth: 1,
		borderRadius: 8,
	},
	listContent: {
		paddingVertical: 2,
	},
	item: {
		height: 34,
		justifyContent: "center",
		alignItems: "center",
		borderRadius: 6,
		marginHorizontal: 4,
		marginVertical: 1,
	},
	itemText: {
		fontSize: 14,
		fontWeight: "500",
	},
	itemTextSelected: {
		fontWeight: "700",
	},
	doneBtn: {
		marginTop: 12,
		paddingVertical: 9,
		borderRadius: 8,
		alignItems: "center",
	},
	doneBtnText: {
		color: "#FFFFFF",
		fontSize: 14,
		fontWeight: "600",
	},
});

const styles = StyleSheet.create({
	iosLabel: {
		fontSize: 13,
		textAlign: "center",
		marginBottom: 4,
	},
	iosActions: {
		flexDirection: "row",
		gap: 10,
		marginTop: 12,
	},
	iosBtn: {
		flex: 1,
		paddingVertical: 13,
		borderRadius: 8,
		alignItems: "center",
	},
	iosBtnCancel: {
		borderWidth: StyleSheet.hairlineWidth,
	},
	iosBtnConfirm: {
		backgroundColor: "#6366F1",
	},
	iosBtnText: {
		fontSize: 15,
		fontWeight: "500",
	},
	pressable: {
		width: "100%",
		borderRadius: 8,
		overflow: "hidden",
	},
	pressed: { opacity: 0.7 },
	container: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		borderWidth: 1,
		borderRadius: 8,
		paddingVertical: 10,
		paddingHorizontal: 12,
		minHeight: 44,
		cursor: "pointer" as any,
	},
	dateTimeText: { fontSize: 14, fontWeight: "500" },
	datetimeWrapper: {
		flexDirection: "row",
		alignItems: "center",
		borderWidth: 1,
		borderRadius: 8,
		overflow: "hidden",
		minHeight: 44,
	},
	datetimePill: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingVertical: 10,
		cursor: "pointer" as any,
	},
	datePill: { flex: 3, paddingLeft: 12, paddingRight: 8 },
	timePill: { flex: 2, paddingLeft: 8, paddingRight: 12 },
	separator: { width: 1, height: "60%" },
	calendarPopover: {
		width: 340,
		padding: 8,
		borderRadius: 12,
	},
	timePopover: {
		width: 220,
		padding: 0,
		borderRadius: 12,
	},
});
