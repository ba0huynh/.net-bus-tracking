import { StyleSheet } from "react-native";
import {
	type RecurrenceEndType,
	RecurrenceEndTypes,
} from "@/common/types/recurence.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import FormField from "../form-field";
import DateTimePicker from "../ui/DateTimePicker";
import { Input } from "../ui/input";
import { RadioGroup, RadioGroupItem } from "../ui/RadioGroup";
import Text from "../ui/text";
import View from "../ui/view";
import type { RecurrenceFormEndSelectProps } from "./recurrence-form.type";

export default function RecurrenceFormEndSelectSection({
	onChange,
	end,
}: RecurrenceFormEndSelectProps) {
	const { t } = useTranslate("comp:recurrenceForm.end.");
	const { colors } = useTheme();
	return (
		<FormField label={t("label")}>
			<View surface="transparent" style={styles.endSection}>
				<RadioGroup
					value={end.type}
					onValueChange={(v) => onChange("type", v as RecurrenceEndType)}
					style={styles.radioGroup}
				>
					<View
						surface="transparent"
						style={[
							styles.endOptionCard,
							{
								borderColor: colors.border,
								backgroundColor: colors.surface,
							},
						]}
					>
						<View surface="transparent" style={styles.radioOption}>
							<RadioGroupItem value={RecurrenceEndTypes.Never} />
							<Text style={[styles.radioLabel, { color: colors.text }]}>
								{t("type.never")}
							</Text>
						</View>
					</View>

					<View
						surface="transparent"
						style={[
							styles.endOptionCard,
							{
								borderColor: colors.border,
								backgroundColor: colors.surface,
							},
						]}
					>
						<View surface="transparent" style={styles.radioOption}>
							<RadioGroupItem value={RecurrenceEndTypes.Count} />
							<Text style={[styles.radioLabel, { color: colors.text }]}>
								{t("type.count")}
							</Text>
						</View>
						<Input
							keyboardType="numeric"
							value={end.count === 0 ? undefined : end.count.toString()}
							onChangeText={(v) => {
								onChange("count", v ? Number(v) : 0);
							}}
							placeholder={t("count.placeholder")}
							disabled={end.type !== RecurrenceEndTypes.Count}
						/>
					</View>

					<View
						surface="transparent"
						style={[
							styles.endOptionCard,
							{
								borderColor: colors.border,
								backgroundColor: colors.surface,
							},
						]}
					>
						<View surface="transparent" style={styles.radioOption}>
							<RadioGroupItem value={RecurrenceEndTypes.Until} />
							<Text style={[styles.radioLabel, { color: colors.text }]}>
								{t("type.until")}
							</Text>
						</View>
						<View
							surface="transparent"
							style={[
								styles.untilPickerWrap,
								end.type !== RecurrenceEndTypes.Until && styles.inactiveControl,
							]}
						>
							<DateTimePicker
								mode="date"
								value={end.until}
								onChange={(d) => {
									onChange("until", d);
								}}
								containerStyle={styles.untilPicker}
							/>
						</View>
					</View>
				</RadioGroup>
			</View>
		</FormField>
	);
}
const styles = StyleSheet.create({
	endSection: {
		gap: 12,
	},
	radioGroup: {
		gap: 10,
	},
	inactiveControl: {
		opacity: 0.6,
	},
	endOptionCard: {
		borderWidth: 1,
		borderRadius: 12,
		padding: 12,
		gap: 10,
	},
	radioOption: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	radioLabel: {
		fontSize: 14,
		fontWeight: "500",
	},
	untilPickerWrap: {
		marginLeft: 24,
	},
	untilPicker: {
		minHeight: 48,
	},
});
