import { StyleSheet, TouchableOpacity } from "react-native";
import {
	type DayOfWeekType,
	DayOfWeekTypes,
} from "@/common/types/recurence.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import FormField from "../form-field";
import Text from "../ui/text";
import View from "../ui/view";
import type { RecurrenceFormWeekSelectProps } from "./recurrence-form.type";

export default function RecurrenceFormWeekSelect({
	selectedDays,
	onChange,
}: RecurrenceFormWeekSelectProps) {
	const { colors } = useTheme();
	const { t } = useTranslate("comp:recurrenceForm.dayWeek.");

	const toggleDay = (day: DayOfWeekType) => {
		if (selectedDays.includes(day)) {
			onChange(selectedDays.filter((d) => d !== day));
		} else {
			onChange([...selectedDays, day]);
		}
	};

	return (
		<FormField label={t("label")}>
			<View surface="transparent" style={styles.container}>
				{Object.values(DayOfWeekTypes).map((day) => {
					const isSelected = selectedDays.includes(day);
					return (
						<TouchableOpacity
							key={day}
							onPress={() => toggleDay(day)}
							style={[
								styles.dayButton,
								{
									backgroundColor: isSelected
										? colors.primary
										: colors.background,
									borderColor: isSelected ? colors.primary : colors.border,
								},
							]}
							activeOpacity={0.7}
						>
							<Text
								style={[
									styles.dayLabel,
									{ color: isSelected ? "#FFFFFF" : colors.text },
								]}
							>
								{t(day)}
							</Text>
						</TouchableOpacity>
					);
				})}
			</View>
		</FormField>
	);
}

const styles = StyleSheet.create({
	container: {
		flexDirection: "row",
		gap: 6,
	},
	dayButton: {
		flex: 1,
		height: 42,
		maxWidth: 56,
		borderRadius: 8,
		borderWidth: 1,
		justifyContent: "center",
		alignItems: "center",
	},
	dayLabel: {
		fontSize: 13,
		fontWeight: "700",
	},
});
