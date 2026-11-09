import { FontAwesome5 } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Switch, TouchableOpacity } from "react-native";
import BottomSheet from "@/components/bottom-sheet";
import { useTheme } from "@/hooks/contexts/theme.context";
import Text from "../../../components/ui/text"; // Your custom Text component
import View from "../../../components/ui/view"; // Your custom View component

interface ScheduleFilterModalProps {
	visible: boolean;
	onVisibleChange: (visible: boolean) => void;
	initialSchedule: boolean;
	onScheduleSelect: (schedule: boolean) => void;
}

const ScheduleFilterModal = ({
	visible,
	onVisibleChange,
	initialSchedule,
	onScheduleSelect,
}: ScheduleFilterModalProps) => {
	const router = useRouter();
	const { t } = useTranslation();
	const { colors, isDark } = useTheme();
	const [scheduleEnabled, setScheduleEnabled] = useState(initialSchedule);

	const handleToggle = (value: boolean) => {
		setScheduleEnabled(value);
		onScheduleSelect(value);
		onVisibleChange(false);
	};

	return (
		<BottomSheet visible={visible} onDismiss={() => onVisibleChange(false)}>
			{/* Transparent: the sheet paints the background and rounds the top
          corners itself, so a surface-coloured panel here would sit inside it
          as a visibly different block. */}
			<View surface="transparent" style={styles.container}>
				<TouchableOpacity
					style={[
						styles.switchRow,
						{ backgroundColor: isDark ? colors.background : colors.surface },
					]}
					onPress={() => handleToggle(!scheduleEnabled)}
					activeOpacity={0.7}
					accessibilityRole="switch"
					accessibilityState={{ checked: scheduleEnabled }}
					accessibilityLabel={t("scheduleFilter.enableSchedule")}
				>
					<Text style={{ color: colors.text }}>
						{t("scheduleFilter.enableSchedule")}
					</Text>
					<View surface="transparent" pointerEvents="none">
						<Switch
							value={scheduleEnabled}
							trackColor={{ false: colors.border, true: "#34C759" }}
							thumbColor={isDark ? "#F4F4F4" : "#FFFFFF"}
						/>
					</View>
				</TouchableOpacity>

				<TouchableOpacity
					style={[
						styles.editAvailabilityContainer,
						{
							borderColor: colors.border,
							backgroundColor: isDark ? colors.background : colors.surface,
						},
					]}
					onPress={() => {
						onVisibleChange(false);
						router.push("/availability");
					}}
					activeOpacity={0.7}
				>
					<FontAwesome5 name="edit" size={14} color={colors.textMuted} />
					<Text style={[styles.editAvailabilityText, { color: colors.text }]}>
						{t("scheduleFilter.editAvailability")}
					</Text>
				</TouchableOpacity>
			</View>
		</BottomSheet>
	);
};

export default ScheduleFilterModal;

const styles = StyleSheet.create({
	container: {
		width: "100%",
		gap: 12,
		padding: 20,
		// No radius of its own: the sheet rounds its top corners and clips to
		// them, and a second rounded box inside would read as a card in a card.
	},
	switchRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		paddingVertical: 12,
		paddingHorizontal: 12,
		borderRadius: 12,
	},
	editAvailabilityContainer: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center", // Center for better look as a primary action
		gap: 8,
		padding: 14,
		borderRadius: 12,
		borderWidth: 1,
		borderStyle: "dashed",
		marginTop: 8,
	},
	editAvailabilityText: {
		fontSize: 14,
		fontWeight: "500",
	},
});
