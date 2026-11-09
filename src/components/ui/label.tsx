import React from "react";
import type { TextInstance } from "react-native";
import { Text as RNText, StyleSheet, type TextProps } from "react-native";
import { withFont } from "@/common/styles/font";
import { useTheme } from "@/hooks/contexts/theme.context";

interface LabelProps extends TextProps {
	disabled?: boolean;
}

const Label = React.forwardRef<TextInstance, LabelProps>(
	({ style, disabled, ...props }, ref) => {
		const { colors } = useTheme();

		return (
			<RNText
				ref={ref}
				style={withFont(
					StyleSheet.flatten([
						styles.label,
						{ color: colors.text }, // Dynamic theme color
						disabled && styles.disabled,
						style,
					]),
				)}
				{...props}
			/>
		);
	},
);

Label.displayName = "Label";

const styles = StyleSheet.create({
	label: {
		fontSize: 14, // text-sm
		fontWeight: "500", // font-medium
		lineHeight: 18, // Slightly increased for better readability in RN
	},
	disabled: {
		opacity: 0.5, // Standard disabled opacity
	},
});

export { Label };
