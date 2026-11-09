import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { shadows } from "@/common/styles/shadow";
import { useTheme } from "@/hooks/contexts/theme.context";
import Text from "./text";

export type SegmentOption<T extends string> = { value: T; label: string };

/**
 * A row of mutually exclusive choices. Scrolls sideways when the options do
 * not fit, so it also serves as a filter chip row.
 */
export default function Segmented<T extends string>({
	options,
	value,
	onChange,
	scrollable = false,
}: {
	options: SegmentOption<T>[];
	value: T;
	onChange: (value: T) => void;
	scrollable?: boolean;
}) {
	const { colors, isDark } = useTheme();
	const items = options.map((o) => {
		const active = o.value === value;
		return (
			<Pressable
				key={o.value}
				onPress={() => onChange(o.value)}
				accessibilityRole="tab"
				accessibilityState={{ selected: active }}
				style={[
					styles.item,
					!scrollable && styles.itemFill,
					active && {
						backgroundColor: isDark ? colors.primarySubtle : colors.background,
						...styles.activeShadow,
					},
				]}
			>
				<Text
					numberOfLines={1}
					style={[
						styles.label,
						{ color: active ? colors.primary : colors.textMuted },
					]}
				>
					{o.label}
				</Text>
			</Pressable>
		);
	});

	const trackStyle = [
		styles.track,
		{ backgroundColor: isDark ? colors.surface : "#EEF2F6" },
	];
	if (scrollable) {
		return (
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				contentContainerStyle={[trackStyle, styles.scrollTrack]}
			>
				{items}
			</ScrollView>
		);
	}
	return <View style={trackStyle}>{items}</View>;
}

const styles = StyleSheet.create({
	track: { flexDirection: "row", borderRadius: 12, padding: 3, gap: 3 },
	scrollTrack: { alignSelf: "flex-start" },
	item: {
		paddingVertical: 8,
		paddingHorizontal: 14,
		borderRadius: 9,
		alignItems: "center",
		justifyContent: "center",
	},
	itemFill: { flex: 1 },
	activeShadow: shadows.sm,
	label: { fontSize: 14, fontWeight: "700" },
});
