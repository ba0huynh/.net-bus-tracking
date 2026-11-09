import { Check } from "lucide-react-native";
import React from "react";
import type { ViewInstance } from "react-native";
import { StyleSheet, TouchableOpacity, type View } from "react-native";

interface CheckboxProps {
	checked?: boolean;
	onCheckedChange?: (checked: boolean) => void;
	disabled?: boolean;
	style?: object;
}

const Checkbox = React.forwardRef<ViewInstance, CheckboxProps>(
	({ checked = false, onCheckedChange, disabled, style }, ref) => (
		<TouchableOpacity
			ref={ref}
			onPress={() => onCheckedChange?.(!checked)}
			disabled={disabled}
			activeOpacity={0.7}
			style={[
				styles.root,
				checked && styles.checked,
				disabled && styles.disabled,
				style,
			]}
		>
			{checked && <Check size={12} color="#ffffff" />}
		</TouchableOpacity>
	),
);

Checkbox.displayName = "Checkbox";

const styles = StyleSheet.create({
	root: {
		height: 16, // h-4
		width: 16, // w-4
		borderRadius: 2, // rounded-sm
		borderWidth: 1,
		borderColor: "#0284c7", // primary
		alignItems: "center",
		justifyContent: "center",
	},
	checked: {
		backgroundColor: "#0284c7", // data-[state=checked]:bg-primary
		borderColor: "#0284c7",
	},
	disabled: {
		opacity: 0.5, // disabled:opacity-50
	},
});

export { Checkbox };
