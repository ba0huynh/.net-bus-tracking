import { ChevronRight, type LucideIcon } from "lucide-react-native";
import { StyleSheet, TouchableOpacity } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

/** One row of the employer's "manage" list: icon, label, sub-line, chevron. */
export default function ManageLink({
	Icon,
	label,
	description,
	onPress,
}: {
	Icon: LucideIcon;
	label: string;
	description: string;
	onPress: () => void;
}) {
	const { colors } = useTheme();
	return (
		<TouchableOpacity
			onPress={onPress}
			activeOpacity={0.7}
			style={[
				styles.link,
				{ backgroundColor: colors.surface, borderColor: colors.border },
			]}
		>
			<View
				surface="transparent"
				style={[styles.linkIcon, { backgroundColor: colors.primarySubtle }]}
			>
				<Icon size={18} color={colors.primary} />
			</View>
			<View surface="transparent" style={styles.linkLabels}>
				<Text variant="label" style={styles.linkLabel}>
					{label}
				</Text>
				<Text variant="muted" style={styles.linkDescription}>
					{description}
				</Text>
			</View>
			<ChevronRight size={18} color={colors.textMuted} />
		</TouchableOpacity>
	);
}

const styles = StyleSheet.create({
	link: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		borderRadius: 12,
		borderWidth: 1,
		padding: 12,
	},
	linkIcon: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
	},
	linkLabels: {
		flex: 1,
		gap: 2,
	},
	linkLabel: {
		fontSize: 15,
	},
	linkDescription: {
		fontSize: 13,
	},
});
