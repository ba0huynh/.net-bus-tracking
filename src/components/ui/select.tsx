import { Check, ChevronDown, ChevronUp } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useTheme } from "@/hooks/contexts/theme.context";
import Text from "./text";

export type SelectOption<T extends string | number> = {
	value: T;
	label: string;
	description?: string;
};

/**
 * A field that opens its options in place, under itself. Inline on purpose:
 * selects live inside form sheets, and a second Modal on top of a visible one
 * is silently refused on iOS.
 */
export default function Select<T extends string | number>({
	value,
	options,
	onChange,
	placeholder = "—",
	allowClear,
	clearLabel = "—",
}: {
	value: T | null | undefined;
	options: SelectOption<T>[];
	onChange: (value: T | null) => void;
	placeholder?: string;
	/** Kept for call sites that name the list; shown as the placeholder. */
	title?: string;
	allowClear?: boolean;
	clearLabel?: string;
}) {
	const { colors, isDark } = useTheme();
	const [open, setOpen] = useState(false);
	const current = options.find((o) => o.value === value);
	const Chevron = open ? ChevronUp : ChevronDown;

	const pick = (next: T | null) => {
		setOpen(false);
		onChange(next);
	};

	return (
		<View>
			<Pressable
				onPress={() => setOpen((o) => !o)}
				accessibilityRole="button"
				accessibilityState={{ expanded: open }}
				style={[
					styles.field,
					{
						borderColor: open ? colors.primary : colors.border,
						backgroundColor: isDark ? colors.surface : "#ffffff",
					},
				]}
			>
				<Text
					numberOfLines={1}
					style={[styles.value, !current && { color: colors.textMuted }]}
				>
					{current?.label ?? placeholder}
				</Text>
				<Chevron size={18} color={colors.textMuted} />
			</Pressable>

			{open ? (
				<View
					style={[
						styles.list,
						{ borderColor: colors.border, backgroundColor: colors.background },
					]}
				>
					<ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
						{allowClear ? (
							<Option
								label={clearLabel}
								selected={value === null || value === undefined}
								onPress={() => pick(null)}
							/>
						) : null}
						{options.map((o) => (
							<Option
								key={String(o.value)}
								label={o.label}
								description={o.description}
								selected={o.value === value}
								onPress={() => pick(o.value)}
							/>
						))}
					</ScrollView>
				</View>
			) : null}
		</View>
	);
}

function Option({
	label,
	description,
	selected,
	onPress,
}: {
	label: string;
	description?: string;
	selected: boolean;
	onPress: () => void;
}) {
	const { colors } = useTheme();
	return (
		<Pressable
			onPress={onPress}
			style={({ pressed }) => [
				styles.option,
				{ borderBottomColor: colors.border },
				pressed && { backgroundColor: colors.primarySubtle },
			]}
		>
			<View style={{ flex: 1 }}>
				<Text
					style={[styles.optionLabel, selected && { color: colors.primary }]}
				>
					{label}
				</Text>
				{description ? <Text variant="caption">{description}</Text> : null}
			</View>
			{selected ? <Check size={18} color={colors.primary} /> : null}
		</Pressable>
	);
}

const styles = StyleSheet.create({
	field: {
		height: 48,
		borderWidth: 1.5,
		borderRadius: 12,
		paddingHorizontal: 14,
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	value: { flex: 1, fontSize: 14, fontWeight: "600" },
	list: {
		marginTop: 6,
		maxHeight: 260,
		borderWidth: 1,
		borderRadius: 12,
		overflow: "hidden",
	},
	option: {
		flexDirection: "row",
		alignItems: "center",
		paddingVertical: 12,
		paddingHorizontal: 14,
		borderBottomWidth: StyleSheet.hairlineWidth,
		gap: 8,
	},
	optionLabel: { fontSize: 15, fontWeight: "600" },
});
