import { ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "@/hooks/contexts/theme.context";
import Text from "./text";

/**
 * One row of a list: optional leading element, title, subtitle, trailing.
 *
 * The pressable area (left, text, chevron) and `right` are siblings, not
 * nested: `right` often holds its own buttons (favourite star, delete), and a
 * button inside a button is invalid HTML on the web.
 */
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
	const main = (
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
			{chevron && !right ? (
				<ChevronRight size={18} color={colors.textMuted} />
			) : null}
		</>
	);

	return (
		<View style={[styles.row, { borderBottomColor: colors.border }]}>
			{onPress ? (
				<Pressable
					onPress={onPress}
					accessibilityRole="button"
					style={({ pressed }) => [
						styles.main,
						pressed && { backgroundColor: colors.primarySubtle },
					]}
				>
					{main}
				</Pressable>
			) : (
				<View style={styles.main}>{main}</View>
			)}
			{right ? <View style={styles.right}>{right}</View> : null}
		</View>
	);
}

const styles = StyleSheet.create({
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	main: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 12,
		paddingHorizontal: 4,
	},
	left: { alignItems: "center", justifyContent: "center" },
	body: { flex: 1, gap: 2 },
	title: { fontSize: 15, fontWeight: "700" },
	subtitle: { fontSize: 13 },
	right: { alignItems: "flex-end", gap: 4, paddingRight: 4 },
});
