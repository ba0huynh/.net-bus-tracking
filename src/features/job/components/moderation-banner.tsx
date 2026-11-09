import { EyeOff, ShieldAlert } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { JobType } from "@/entities/job.entity";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * On the employer's own job: says when the job is held for review (`flagged`)
 * or was hidden by an admin (`hidden`), with the admin's note. Nothing for an
 * `ok` job, or from a server that does not send a status.
 */
export default function ModerationBanner({
	status,
	note,
}: {
	status: JobType["moderationStatus"];
	note?: string | null;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	if (status !== "flagged" && status !== "hidden") return null;
	const color = status === "hidden" ? colors.danger : colors.warning;
	const Icon = status === "hidden" ? EyeOff : ShieldAlert;
	return (
		<View
			surface="transparent"
			style={[
				styles.banner,
				{ backgroundColor: color + "15", borderColor: color + "55" },
			]}
			accessibilityRole="alert"
		>
			<Icon size={20} color={color} />
			<View surface="transparent" style={styles.body}>
				<Text style={[styles.title, { color }]}>
					{t(
						status === "hidden"
							? "moderation.hiddenHint"
							: "moderation.flaggedHint",
					)}
				</Text>
				<Text style={styles.text}>
					{t(
						status === "hidden"
							? "moderation.hiddenBody"
							: "moderation.flaggedBody",
					)}
				</Text>
				{!!note && (
					<Text style={styles.text}>{t("moderation.note", { note })}</Text>
				)}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	banner: {
		flexDirection: "row",
		gap: 12,
		padding: 14,
		borderRadius: 12,
		borderWidth: 1,
	},
	body: { flex: 1, gap: 4 },
	title: { fontSize: 15, fontWeight: "700" },
	text: { fontSize: 14, lineHeight: 20 },
});
