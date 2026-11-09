import { router } from "expo-router";
import { ChevronRight, Sparkles } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Image, StyleSheet, TouchableOpacity } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

/** Entry to the AI job assistant, shown at the top of the job create screen. */
export default function AiJobBanner() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	return (
		<TouchableOpacity
			onPress={() => router.push("/employer/jobs/ai")}
			activeOpacity={0.8}
			accessibilityRole="button"
			style={[
				styles.aiBanner,
				{
					backgroundColor: colors.primarySubtle,
					borderColor: colors.primary + "33",
				},
			]}
		>
			<Image
				source={require("@/../assets/images/mascot-ai-job-assistant.png")}
				style={styles.aiMascot}
				resizeMode="contain"
			/>
			<View surface="transparent" style={styles.aiText}>
				<View surface="transparent" style={styles.aiTitleRow}>
					<Sparkles size={15} color={colors.primary} />
					<Text style={[styles.aiTitle, { color: colors.primary }]}>
						{t("view:jobAiAssistant.entryTitle")}
					</Text>
				</View>
				<Text variant="caption" numberOfLines={2}>
					{t("view:jobAiAssistant.entrySubtitle")}
				</Text>
			</View>
			<ChevronRight size={18} color={colors.primary} />
		</TouchableOpacity>
	);
}

const styles = StyleSheet.create({
	aiBanner: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		borderWidth: 1,
		borderRadius: 14,
		paddingVertical: 8,
		paddingLeft: 8,
		paddingRight: 12,
	},
	// The art is 1104×600.
	aiMascot: { width: 92, height: 50 },
	aiText: { flex: 1, gap: 2 },
	aiTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
	aiTitle: { fontSize: 14, fontWeight: "700" },
});
