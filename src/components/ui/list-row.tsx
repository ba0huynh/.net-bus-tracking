import { ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "@/hooks/contexts/theme.context";
import Text from "./text";

/** One row of a list: optional leading element, title, subtitle, trailing. */
export default function ListRow({
	title,
	subtitle,
	left,
	right,
	onPress,
	chevron = !!onPress,
}: {
	title: ReactNode;
	subtitle?: ReactNode;
	left?: ReactNode;
	right?: ReactNode;
	onPress?: () => void;
	chevron?: boolean;
}) {
	const { colors } = useTheme();
	const content = (
		<>
			{left ? <View style={styles.left}>{left}</View> : null}
			<View style={styles.body}>
				{typeof title === "string" ? (
					<Text style={styles.title} numberOfLines={2}>
						{title}
					</Text>
				) : (
					title
				)}
				{typeof subtitle === "string" ? (
					<Text variant="muted" style={styles.subtitle} numberOfLines={2}>
						{subtitle}
					</Text>
				) : (
					subtitle
				)}
			</View>
			{right ? <View style={styles.right}>{right}</View> : null}
			{chevron ? <ChevronRight size={18} color={colors.textMuted} /> : null}
		</>
	);
	const rowStyle = [styles.row, { borderBottomColor: colors.border }];
	if (!onPress) return <View style={rowStyle}>{content}</View>;
	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			style={({ pressed }) => [
				rowStyle,
				pressed && { backgroundColor: colors.primarySubtle },
			]}
		>
			{content}
		</Pressable>
	);
}

const styles = StyleSheet.create({
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 12,
		paddingHorizontal: 4,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	left: { alignItems: "center", justifyContent: "center" },
	body: { flex: 1, gap: 2 },
	title: { fontSize: 15, fontWeight: "700" },
	subtitle: { fontSize: 13 },
	right: { alignItems: "flex-end", gap: 4 },
});
