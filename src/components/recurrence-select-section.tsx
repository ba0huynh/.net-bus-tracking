import { Repeat, X } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, TouchableOpacity } from "react-native";
import { useTheme } from "@/hooks/contexts/theme.context";
import useRecurrenceSummary from "@/hooks/recurrence-summary.hook";
import useTranslate from "@/hooks/translate.hook";
import RecurrenceForm from "./recurrence-form/recurrence-form";
import type { RecurrenceFormProps } from "./recurrence-form/recurrence-form.type";
import ModalUI from "./ui/modal";
import Text from "./ui/text";
import View from "./ui/view";

type RecurrenceSelectSectionProps = Omit<RecurrenceFormProps, "onBack">;

export default function RecurrenceSelectSection({
	onSave,
	onExcludeFromRecurrence,
	...props
}: RecurrenceSelectSectionProps) {
	const [showModal, setShowModal] = useState(false);
	const { colors } = useTheme();
	const { t } = useTranslate("comp:recurrenceSelectSection.");
	const formatRuleSummary = useRecurrenceSummary();

	const getRecurrenceSummary = () => {
		if (props.initialValue) {
			return formatRuleSummary(props.initialValue);
		}
		if (props.isShiftRecurrence) {
			if (props.initialValue === null && props.defaultRecurrence) {
				return t("noRecurrenceSelected");
			}
			return t("followDay");
		}
		return t("noRecurrenceSelected");
	};

	const recurrenceSummary = getRecurrenceSummary();
	const isExcludedFromDayRecurrence =
		props.isShiftRecurrence &&
		props.initialValue === null &&
		!!props.defaultRecurrence;
	const isFollowingDayRecurrence =
		props.isShiftRecurrence &&
		props.initialValue == null &&
		!isExcludedFromDayRecurrence &&
		!!props.defaultRecurrence;
	const hasCustomRecurrence = !!props.initialValue;
	const isHighlighted = hasCustomRecurrence || isFollowingDayRecurrence;
	const showClearBtn = hasCustomRecurrence || isExcludedFromDayRecurrence;

	return (
		<View surface="transparent">
			<TouchableOpacity
				style={styles.row}
				onPress={() => setShowModal(true)}
				activeOpacity={0.7}
				hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
			>
				<Repeat
					size={18}
					color={isHighlighted ? colors.primary : colors.textMuted}
				/>
				<Text
					style={[
						styles.summaryText,
						{
							color:
								isHighlighted || isExcludedFromDayRecurrence
									? colors.text
									: colors.textMuted,
						},
					]}
				>
					{recurrenceSummary}
				</Text>
				{showClearBtn && (
					<TouchableOpacity
						onPress={(e) => {
							e.stopPropagation();
							props.onDelete();
						}}
						hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
						style={styles.removeBtn}
						activeOpacity={0.6}
					>
						<X size={16} color={colors.textMuted} />
					</TouchableOpacity>
				)}
			</TouchableOpacity>

			<ModalUI
				mode="fullscreen"
				visible={showModal}
				onVisibleChange={setShowModal}
			>
				{showModal && (
					<RecurrenceForm
						{...props}
						onBack={() => setShowModal(false)}
						onExcludeFromRecurrence={
							onExcludeFromRecurrence
								? () => {
										setShowModal(false);
										onExcludeFromRecurrence();
									}
								: undefined
						}
						onSave={(rule) => {
							setShowModal(false);
							onSave(rule);
						}}
					/>
				)}
			</ModalUI>
		</View>
	);
}

const styles = StyleSheet.create({
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 4,
	},
	summaryText: {
		flex: 1,
		fontSize: 15,
		fontWeight: "500",
	},
	removeBtn: {
		width: 28,
		height: 28,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 14,
	},
});
