import { Check, ChevronDown } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import BottomSheet from "@/components/bottom-sheet";
import { useTheme } from "@/hooks/contexts/theme.context";
import Text from "./text";

export type SelectOption<T extends string | number> = {
	value: T;
	label: string;
	description?: string;
};

/** A field that opens a sheet of options. Works the same on web and native. */
export default function Select<T extends string | number>({
	value,
	options,
	onChange,
	placeholder = "—",
	title,
	allowClear,
	clearLabel = "—",
}: {
	value: T | null | undefined;
	options: SelectOption<T>[];
	onChange: (value: T | null) => void;
	placeholder?: string;
	title?: string;
	allowClear?: boolean;
	clearLabel?: string;
}) {
	const { colors, isDark } = useTheme();
	const [open, setOpen] = useState(false);
	const current = options.find((o) => o.value === value);

	const pick = (next: T | null) => {
		setOpen(false);
		onChange(next);
	};

	return (
		<>
			<Pressable
				onPress={() => setOpen(true)}
				accessibilityRole="button"
				style={[
					styles.field,
					{
						borderColor: colors.border,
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
				<ChevronDown size={18} color={colors.textMuted} />
			</Pressable>

			<BottomSheet visible={open} onDismiss={() => setOpen(false)}>
				{title ? (
					<Text variant="subheading" style={styles.title}>
						{title}
					</Text>
				) : null}
				<ScrollView style={styles.list}>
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
			</BottomSheet>
		</>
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
				<Text style={[styles.optionLabel, selected && { color: colors.primary }]}>
					{label}
				</Text>
				{description ? (
					<Text variant="caption">{description}</Text>
				) : null}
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
	title: { marginBottom: 8, fontWeight: "700" },
	list: { maxHeight: 420 },
	option: {
		flexDirection: "row",
		alignItems: "center",
		paddingVertical: 14,
		paddingHorizontal: 4,
		borderBottomWidth: StyleSheet.hairlineWidth,
		gap: 8,
	},
	optionLabel: { fontSize: 15, fontWeight: "600" },
});
