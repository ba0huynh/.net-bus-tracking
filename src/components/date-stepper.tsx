import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import type { IsoDate } from "@/api/types";
import { formatDate, shiftDate, todayIso } from "@/common/format/time";
import Text from "@/components/ui/text";
import { useTheme } from "@/hooks/contexts/theme.context";

/** ◀ date ▶ for picking a service date one day at a time. */
export default function DateStepper({
	value,
	onChange,
	label,
}: {
	value: IsoDate;
	onChange: (date: IsoDate) => void;
	label?: string;
}) {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const isToday = value === todayIso();
	return (
		<View
			style={[
				styles.row,
				{ borderColor: colors.border, backgroundColor: colors.surface },
			]}
		>
			<Pressable
				onPress={() => onChange(shiftDate(value, -1))}
				hitSlop={8}
				accessibilityLabel={t("common.previousDay")}
				style={styles.arrow}
			>
				<ChevronLeft size={20} color={colors.primary} />
			</Pressable>
			<Pressable
				onPress={() => onChange(todayIso())}
				style={styles.center}
				accessibilityLabel={t("common.today")}
			>
				{label ? <Text variant="caption">{label}</Text> : null}
				<Text style={styles.date}>
					{formatDate(value)}
					{isToday ? ` · ${t("common.today")}` : ""}
				</Text>
			</Pressable>
			<Pressable
				onPress={() => onChange(shiftDate(value, 1))}
				hitSlop={8}
				accessibilityLabel={t("common.nextDay")}
				style={styles.arrow}
			>
				<ChevronRight size={20} color={colors.primary} />
			</Pressable>
		</View>
	);
}

const styles = StyleSheet.create({
	row: {
		flexDirection: "row",
		alignItems: "center",
		borderWidth: StyleSheet.hairlineWidth,
		borderRadius: 12,
		paddingVertical: 6,
	},
	arrow: { paddingHorizontal: 12, paddingVertical: 6 },
	center: { flex: 1, alignItems: "center" },
	date: { fontSize: 15, fontWeight: "700" },
});
