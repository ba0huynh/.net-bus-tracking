// components/EmptyState.tsx

import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, type ViewStyle } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useTheme } from "@/hooks/contexts/theme.context";
import Text from "../ui/text";
import View from "../ui/view";

type EmptyStateProps = {
	icon?: keyof typeof Ionicons.glyphMap;
	title: string;
	description?: string;
	actionLabel?: string;
	onAction?: () => void;
	style?: ViewStyle;
};

export default function EmptyState({
	icon = "file-tray-outline",
	title,
	description,
	actionLabel,
	onAction,
	style,
}: EmptyStateProps) {
	const { colors } = useTheme();

	return (
		<Animated.View
			entering={FadeIn.duration(300)}
			style={[styles.container, style]}
		>
			<View style={[styles.iconWrapper, { backgroundColor: colors.surface }]}>
				<Ionicons name={icon} size={40} color={colors.text} />
			</View>

			<Text style={[styles.title, { color: colors.text }]}>{title}</Text>

			{description ? (
				<Text style={[styles.description, { color: colors.text }]}>
					{description}
				</Text>
			) : null}

			{actionLabel && onAction ? (
				<Animated.View style={styles.actionWrapper}>
					<Text
						onPress={onAction}
						style={[styles.actionText, { color: colors.primary }]}
					>
						{actionLabel}
					</Text>
				</Animated.View>
			) : null}
		</Animated.View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 32,
		paddingVertical: 48,
	},
	iconWrapper: {
		width: 80,
		height: 80,
		borderRadius: 40,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 16,
	},
	title: {
		fontSize: 17,
		fontWeight: "600",
		textAlign: "center",
		marginBottom: 6,
	},
	description: {
		fontSize: 14,
		textAlign: "center",
		lineHeight: 20,
		marginBottom: 20,
	},
	actionWrapper: {
		paddingVertical: 10,
		paddingHorizontal: 20,
		borderRadius: 8,
	},
	actionText: {
		fontSize: 15,
		fontWeight: "600",
	},
});
