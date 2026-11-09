import * as React from "react";
import type { ViewInstance } from "react-native";
import {
	ActivityIndicator,
	Pressable,
	type PressableProps,
	type StyleProp,
	StyleSheet,
	type TextStyle,
	View,
	type ViewStyle,
} from "react-native";
import { Text } from "@/components/ui/font-text";
import { useTheme } from "@/hooks/contexts/theme.context";

// ─── Types ────────────────────────────────────────────────────────────────────

type Variant =
	| "default"
	| "destructive"
	| "outline"
	| "secondary"
	| "ghost"
	| "link";

type Size = "default" | "sm" | "lg" | "icon";

export interface ButtonProps extends Omit<PressableProps, "style"> {
	variant?: Variant;
	size?: Size;
	loading?: boolean;
	label?: string;
	icon?: React.ReactNode;
	style?: StyleProp<ViewStyle>;
	textStyle?: StyleProp<TextStyle>;
	children?: React.ReactNode;
}

// ─── Component ────────────────────────────────────────────────────────────────

const Button = React.forwardRef<ViewInstance, ButtonProps>(
	(
		{
			variant = "default",
			size = "default",
			loading = false,
			label,
			icon,
			style,
			textStyle,
			disabled,
			children,
			...props
		},
		ref,
	) => {
		const { colors, isDark } = useTheme();
		const isDisabled = disabled || loading;

		// ─── Dynamic Styles based on Theme ────────────────────────────────────────

		const containerVariants: Record<Variant, ViewStyle> = {
			default: { backgroundColor: colors.primary },
			destructive: { backgroundColor: colors.danger },
			outline: {
				backgroundColor: "transparent",
				borderWidth: 1.5,
				borderColor: colors.border,
			},
			secondary: { backgroundColor: isDark ? colors.surface : "#f1f5f9" },
			ghost: { backgroundColor: "transparent" },
			link: { backgroundColor: "transparent" },
		};

		const containerVariantPressed: Record<Variant, ViewStyle> = {
			default: { opacity: 0.9 },
			destructive: { opacity: 0.9 },
			outline: { backgroundColor: colors.primarySubtle },
			secondary: { opacity: 0.8 },
			ghost: { backgroundColor: colors.primarySubtle },
			link: { opacity: 0.7 },
		};

		const textVariants: Record<Variant, TextStyle> = {
			default: { color: "#ffffff" },
			destructive: { color: "#ffffff" },
			outline: { color: colors.text },
			secondary: { color: colors.text },
			ghost: { color: colors.primary },
			link: {
				color: colors.primary,
				textDecorationLine: "underline",
			},
		};

		const containerSizes: Record<Size, ViewStyle> = {
			default: { height: 48, paddingHorizontal: 20 },
			sm: { height: 36, paddingHorizontal: 12, borderRadius: 6 },
			lg: { height: 56, paddingHorizontal: 32, borderRadius: 12 },
			icon: { height: 40, width: 40, paddingHorizontal: 0 },
		};

		const textSizes: Record<Size, TextStyle> = {
			default: { fontSize: 15 },
			sm: { fontSize: 13 },
			lg: { fontSize: 16 },
			icon: { fontSize: 14 },
		};

		return (
			<Pressable
				ref={ref}
				disabled={isDisabled}
				style={({ pressed }) => [
					styles.base,
					containerVariants[variant],
					containerSizes[size],
					pressed && !isDisabled && containerVariantPressed[variant],
					isDisabled && styles.disabled,
					style,
				]}
				accessibilityRole="button"
				accessibilityState={{ disabled: isDisabled, busy: loading }}
				{...props}
			>
				{({ pressed }) => (
					<>
						{loading ? (
							<ActivityIndicator
								size="small"
								color={textVariants[variant].color as string}
							/>
						) : (
							icon && <View style={styles.icon}>{icon}</View>
						)}

						{children
							? typeof children === "string"
								? renderText(
										children,
										textVariants[variant],
										textSizes[size],
										isDisabled,
										textStyle,
									)
								: children
							: label
								? renderText(
										label,
										textVariants[variant],
										textSizes[size],
										isDisabled,
										textStyle,
									)
								: null}
					</>
				)}
			</Pressable>
		);
	},
);

Button.displayName = "Button";

function renderText(
	text: string,
	variantStyle: TextStyle,
	sizeStyle: TextStyle,
	disabled: boolean | undefined,
	textStyle?: StyleProp<TextStyle>,
) {
	return (
		<Text
			style={[
				styles.text,
				variantStyle,
				sizeStyle,
				disabled && styles.textDisabled,
				textStyle,
			]}
			numberOfLines={1}
		>
			{text}
		</Text>
	);
}

// ─── Base Styles ──────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
	base: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 10,
		borderRadius: 12,
	} as ViewStyle,
	text: {
		fontWeight: "700",
		includeFontPadding: false,
	} as TextStyle,
	textDisabled: {
		opacity: 0.5,
	} as TextStyle,
	disabled: {
		opacity: 0.5,
	} as ViewStyle,
	icon: {
		alignItems: "center",
		justifyContent: "center",
	} as ViewStyle,
});

export { Button };

export default Button;
