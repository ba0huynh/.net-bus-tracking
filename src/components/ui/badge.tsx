import { StyleSheet, View } from "react-native";
import { useTheme } from "@/hooks/contexts/theme.context";
import Text from "./text";

export type BadgeTone =
	| "neutral"
	| "primary"
	| "success"
	| "warning"
	| "danger";

/** A small rounded label: statuses, severities, roles. */
export default function Badge({
	label,
	tone = "neutral",
}: {
	label: string;
	tone?: BadgeTone;
}) {
	const { colors } = useTheme();
	const palette: Record<BadgeTone, { bg: string; fg: string }> = {
		neutral: { bg: "#F1F5F9", fg: colors.textMuted },
		primary: { bg: colors.primarySubtle, fg: colors.primary },
		success: { bg: colors.successSubtle, fg: colors.success },
		warning: {
			bg: "#FEF3C7",
			fg: "#B45309",
		},
		danger: { bg: colors.dangerSubtle, fg: colors.danger },
	};
	const { bg, fg } = palette[tone];
	return (
		<View style={[styles.badge, { backgroundColor: bg }]}>
			<Text style={[styles.text, { color: fg }]} numberOfLines={1}>
				{label}
			</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	badge: {
		alignSelf: "flex-start",
		paddingHorizontal: 8,
		paddingVertical: 3,
		borderRadius: 999,
	},
	text: { fontSize: 12, fontWeight: "700" },
});
