import { StyleSheet } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { SupportStatus } from "@/features/support/support.api";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

/** The ticket's status as a small coloured pill. */
export default function SupportStatusBadge({
	status,
}: {
	status: SupportStatus;
}) {
	const { t } = useTranslate("view:support.status.");
	const { colors } = useTheme();

	const color = {
		open: colors.primary,
		in_progress: colors.warning,
		resolved: colors.success,
		closed: colors.textMuted,
	}[status];

	return (
		<View
			surface="transparent"
			style={[styles.badge, { backgroundColor: color + "22" }]}
		>
			<Text style={[styles.label, { color }]}>{t(status)}</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	badge: {
		alignSelf: "flex-start",
		borderRadius: 999,
		paddingHorizontal: 10,
		paddingVertical: 3,
	},
	label: { fontSize: 12, fontWeight: "600" },
});
