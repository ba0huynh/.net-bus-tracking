import { EyeOff } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * A hidden job is gone from search, so this screen — reached by deep link,
 * from a chat, or from a list that predates the hide — is the only place the
 * worker can undo it. Without the banner there is no way back at all.
 *
 * Deliberately says nothing about their application: hiding is not leaving,
 * and someone who hid a job they are still on is still on it.
 */
export function HiddenBanner({
	hidden,
	onUnhide,
}: {
	hidden: boolean;
	onUnhide: () => void;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();

	if (!hidden) return null;

	return (
		<View
			surface="surface"
			style={[styles.banner, { borderColor: colors.border }]}
		>
			<View
				surface="transparent"
				style={[styles.icon, { backgroundColor: colors.border }]}
			>
				<EyeOff size={16} color={colors.textMuted} />
			</View>
			<Text variant="muted" style={styles.text}>
				{t("screens.jobDetail.hiddenNotice")}
			</Text>
			<Button
				variant="outline"
				size="sm"
				label={t("screens.jobDetail.unhide")}
				onPress={onUnhide}
				style={[styles.action, { borderColor: colors.border }]}
				textStyle={[styles.actionText, { color: colors.text }]}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	// The screen's padding places it; it only has to look like the calendar's
	// callouts.
	banner: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		padding: 12,
		borderRadius: 14,
		borderWidth: 1,
	},
	icon: {
		width: 32,
		height: 32,
		borderRadius: 16,
		alignItems: "center",
		justifyContent: "center",
	},
	text: { flex: 1, fontSize: 13, lineHeight: 19 },
	action: {
		height: 34,
		borderRadius: 999,
		borderWidth: 1,
		paddingHorizontal: 14,
	},
	actionText: { fontSize: 13, fontWeight: "600" },
});
