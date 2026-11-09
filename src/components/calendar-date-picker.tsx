import { Calendar } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
	Platform,
	Pressable,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import MonthViewCalendar from "@/components/MonthViewCalendar";
import DateTimePicker from "@/components/ui/DateTimePicker";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import DateServices from "@/services/date.service";

/**
 * A month grid instead of a spinner.
 *
 * Android's native date dialog is already a calendar, so this is for iOS, where
 * `DateTimePicker` falls back to a wheel that hides which day of the week a
 * date lands on — the thing an employer picking a shift day cares about most.
 * Same trigger as `DateTimePicker` so the two sit together in a form.
 */
export default function CalendarDatePicker({
	value,
	onChange,
	minimumDate,
	maximumDate,
	placeholder,
}: {
	value: Date | null;
	onChange: (date: Date) => void;
	/** Omit for "today onwards", matching DateTimePicker's own default. */
	minimumDate?: Date | null;
	maximumDate?: Date | null;
	placeholder?: string;
}) {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const [isOpen, setIsOpen] = useState(false);

	if (Platform.OS === "web") {
		return (
			<DateTimePicker
				mode="date"
				value={value}
				onChange={onChange}
				minimumDate={minimumDate}
				maximumDate={maximumDate}
				placeholder={placeholder}
			/>
		);
	}

	const minDate = minimumDate === undefined ? new Date() : minimumDate;

	return (
		<>
			<Pressable
				onPress={() => setIsOpen(true)}
				style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}
			>
				<View
					surface="background"
					style={[styles.trigger, { borderColor: colors.border }]}
				>
					<Calendar size={16} color={colors.textMuted} />
					<Text
						style={[
							styles.triggerText,
							{ color: value ? colors.text : colors.textMuted },
						]}
					>
						{value
							? DateServices.format({
									date: value,
									formatOptions: {
										weekday: "short",
										day: "2-digit",
										month: "2-digit",
										year: "numeric",
									},
								})
							: (placeholder ?? t("components.dateTimePicker.selectDate"))}
					</Text>
				</View>
			</Pressable>

			{/* Always mounted, shown by `visible`: unmounting it on close cut
                the fade-out short, so it vanished at once. */}
			<ModalUI visible={isOpen} onVisibleChange={(v) => !v && setIsOpen(false)}>
				<View surface="transparent" style={styles.sheet}>
					<View surface="transparent" style={styles.sheetHeader}>
						<Text variant="subheading" style={styles.sheetTitle}>
							{t("components.dateTimePicker.selectDate")}
						</Text>
						<TouchableOpacity
							onPress={() => setIsOpen(false)}
							activeOpacity={0.7}
						>
							<Text style={{ color: colors.primary }}>{t("common.close")}</Text>
						</TouchableOpacity>
					</View>

					{/* Picking a day is the whole interaction, so it closes on
                            the tap rather than asking for a second confirmation. */}
					<MonthViewCalendar
						initialDate={value ?? undefined}
						minDate={minDate ?? undefined}
						maxDate={maximumDate ?? undefined}
						markShifts={false}
						flat
						onDateSelect={(date) => {
							onChange(date);
							setIsOpen(false);
						}}
					/>
				</View>
			</ModalUI>
		</>
	);
}

const styles = StyleSheet.create({
	pressable: { width: "100%" },
	pressed: { opacity: 0.7 },
	trigger: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		borderWidth: 1,
		borderRadius: 10,
		paddingHorizontal: 12,
		paddingVertical: 12,
	},
	triggerText: { fontSize: 14, fontWeight: "500" },

	sheet: { padding: 16, gap: 12 },
	sheetHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
	},
	sheetTitle: { fontSize: 17 },
});
