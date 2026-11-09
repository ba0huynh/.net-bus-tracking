import type { ReactNode } from "react";
import {
	Pressable,
	type StyleProp,
	StyleSheet,
	View,
	type ViewStyle,
} from "react-native";
import { useTheme } from "@/hooks/contexts/theme.context";

/** A bordered panel on the surface colour. Pressable when `onPress` is set. */
export default function Card({
	children,
	onPress,
	style,
	padded = true,
}: {
	children: ReactNode;
	onPress?: () => void;
	style?: StyleProp<ViewStyle>;
	padded?: boolean;
}) {
	const { colors } = useTheme();
	const base = [
		styles.card,
		{ backgroundColor: colors.surface, borderColor: colors.border },
		padded && styles.padded,
		style,
	];
	if (!onPress) return <View style={base}>{children}</View>;
	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			style={({ pressed }) => [base, pressed && { opacity: 0.75 }]}
		>
			{children}
		</Pressable>
	);
}

const styles = StyleSheet.create({
	card: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
	padded: { padding: 14 },
});
