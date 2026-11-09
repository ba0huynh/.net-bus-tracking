import React from "react";
import type { ViewInstance } from "react-native";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { useTheme } from "@/hooks/contexts/theme.context";

// ── RadioGroup ──────────────────────────────────────────────────────────────

interface RadioGroupProps {
	value?: string;
	onValueChange?: (value: string) => void;
	disabled?: boolean;
	style?: object;
	children?: React.ReactNode;
}

const RadioGroupContext = React.createContext<{
	value?: string;
	onValueChange?: (value: string) => void;
	disabled?: boolean;
}>({});

const RadioGroup = React.forwardRef<ViewInstance, RadioGroupProps>(
	({ value, onValueChange, disabled, style, children }, ref) => (
		<RadioGroupContext.Provider value={{ value, onValueChange, disabled }}>
			<View ref={ref} style={[styles.group, style]}>
				{children}
			</View>
		</RadioGroupContext.Provider>
	),
);
RadioGroup.displayName = "RadioGroup";

// ── RadioGroupItem ───────────────────────────────────────────────────────────

interface RadioGroupItemProps {
	value: string;
	disabled?: boolean;
	style?: object;
}

const RadioGroupItem = React.forwardRef<ViewInstance, RadioGroupItemProps>(
	({ value, disabled, style }, ref) => {
		const ctx = React.useContext(RadioGroupContext);
		const { colors } = useTheme();
		const checked = ctx.value === value;
		const isDisabled = disabled || ctx.disabled;

		return (
			<TouchableOpacity
				ref={ref}
				onPress={() => ctx.onValueChange?.(value)}
				disabled={isDisabled}
				activeOpacity={0.7}
				style={[
					styles.item,
					{ borderColor: checked ? colors.primary : colors.textMuted },
					isDisabled && styles.disabled,
					style,
				]}
			>
				{checked && (
					<View
						style={[styles.indicator, { backgroundColor: colors.primary }]}
					/>
				)}
			</TouchableOpacity>
		);
	},
);
RadioGroupItem.displayName = "RadioGroupItem";

// ── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
	group: {
		gap: 8, // gap-2
	},
	item: {
		height: 16, // h-4
		width: 16, // w-4
		borderRadius: 8, // rounded-full
		borderWidth: 1.5,
		alignItems: "center",
		justifyContent: "center",
	},
	indicator: {
		height: 8,
		width: 8,
		borderRadius: 4,
	},
	disabled: {
		opacity: 0.5, // disabled:opacity-50
	},
});

export { RadioGroup, RadioGroupItem };
