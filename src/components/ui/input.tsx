import React, { useEffect, useState } from "react";
import type { TextInputInstance } from "react-native";
import {
	Platform,
	Pressable,
	type StyleProp,
	StyleSheet,
	TextInput,
	type TextInputProps,
	type TextStyle,
	type ViewStyle,
} from "react-native";
import { FONT } from "@/common/styles/font";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * The browser draws its own focus ring on a web text field, which lands
 * inside this component's rounded border and reads as a stray blue box. The
 * border below takes over saying what is focused, so the ring can go.
 */
const noWebOutline =
	Platform.OS === "web"
		? // react-native-web understands this; the native TextStyle type does not.
			({ outlineStyle: "none" } as unknown as TextStyle)
		: null;

interface InputProps extends TextInputProps {
	style?: StyleProp<TextStyle>;
	containerStyle?: StyleProp<ViewStyle>;
	disabled?: boolean;
	icon?: React.ReactNode;
	leftIcon?: React.ReactNode;
	rightIcon?: React.ReactNode;
	onLeftIconPress?: () => void;
	onRightIconPress?: () => void;
	/** Text label rendered in a separated pill on the right (e.g. "đ", "đ/h", "km") */
	suffix?: string;
	/** Optional label rendered above the input */
	label?: string;
	/**
	 * Renders a multiline textarea.
	 * Pass a number to set the minimum visible rows (default 3 when true).
	 */
	textarea?: boolean | number;
	/**
	 * Maximum visible rows for textarea before scrolling internally (default 5).
	 */
	maxRows?: number;
}

/** Strips everything except digits (and a leading "-") */
const stripNonDigits = (text: string) => {
	const negative = text.trim().startsWith("-");
	const digits = text.replace(/[^0-9]/g, "");
	return negative && digits ? `-${digits}` : digits;
};

/** Formats a raw numeric string with "." as the thousands separator */
const formatThousands = (digits: string) => {
	if (!digits) return "";
	const negative = digits.startsWith("-");
	const unsigned = negative ? digits.slice(1) : digits;
	const formatted = unsigned.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
	return negative ? `-${formatted}` : formatted;
};

const Input = React.forwardRef<TextInputInstance, InputProps>(
	(
		{
			style,
			containerStyle,
			disabled,
			icon,
			leftIcon,
			rightIcon,
			onLeftIconPress,
			onRightIconPress,
			suffix,
			label,
			textarea,
			maxRows,
			keyboardType,
			value,
			defaultValue,
			onChangeText,
			onFocus,
			onBlur,
			...props
		},
		ref,
	) => {
		const { colors, isDark } = useTheme();
		const [isFocused, setIsFocused] = useState(false);
		const leftIconToUse = leftIcon || icon;

		const isTextarea = !!textarea;
		const rows = typeof textarea === "number" ? textarea : 1;
		const effectiveMaxRows =
			maxRows !== undefined ? maxRows : Math.max(rows, 5);
		// Line height: fontSize 14 * 1.5 ≈ 21px, plus paddingVertical * 2 (24px)
		const LINE_HEIGHT = 21;
		const VERTICAL_PADDING = 24;
		const minInputHeight = rows * LINE_HEIGHT;
		const maxInputHeight = effectiveMaxRows * LINE_HEIGHT;
		const minContainerHeight = minInputHeight + VERTICAL_PADDING;
		const maxContainerHeight = maxInputHeight + VERTICAL_PADDING;

		const [contentHeight, setContentHeight] = useState<number | undefined>(
			undefined,
		);

		const isNumeric =
			keyboardType === "numeric" || keyboardType === "number-pad";

		// Internal display value (formatted) when uncontrolled, or derived from `value` when controlled
		const [internalValue, setInternalValue] = useState(() =>
			isNumeric
				? formatThousands(stripNonDigits(String(defaultValue ?? "")))
				: defaultValue,
		);

		// If controlled (value is provided or onChangeText is set without defaultValue), ensure a defined string to prevent uncontrolled -> controlled transition warnings.
		const isControlled =
			value !== undefined ||
			(onChangeText !== undefined && defaultValue === undefined);

		const displayValue = isNumeric
			? value !== undefined
				? formatThousands(stripNonDigits(String(value)))
				: internalValue
			: isControlled
				? (value ?? "")
				: undefined;

		useEffect(() => {
			if (!displayValue) {
				setContentHeight(undefined);
			}
		}, [displayValue]);

		const resolvedInputHeight = isTextarea
			? contentHeight !== undefined
				? Math.min(Math.max(contentHeight, minInputHeight), maxInputHeight)
				: minInputHeight
			: undefined;

		const resolvedContainerHeight = isTextarea
			? resolvedInputHeight !== undefined
				? resolvedInputHeight + VERTICAL_PADDING
				: undefined
			: undefined;

		const handleChangeText = (text: string) => {
			if (isNumeric) {
				const raw = stripNonDigits(text);
				if (raw.length > 9) return;
				const formatted = formatThousands(raw);
				if (value === undefined) setInternalValue(formatted);
				onChangeText?.(raw);
				return;
			}
			onChangeText?.(text);
		};

		return (
			<View surface="transparent" style={styles.wrapper}>
				{label && (
					<Text variant="label" style={styles.label}>
						{label}
					</Text>
				)}

				<View
					surface="transparent"
					style={[
						styles.container,
						{
							backgroundColor: isDark ? colors.surface : "#ffffff",
							// The focused field says so with its own border, in the app's
							// colours, on every platform.
							borderColor: isFocused ? colors.primary : colors.border,
						},
						isTextarea
							? {
									height: resolvedContainerHeight,
									minHeight: minContainerHeight,
									maxHeight: maxContainerHeight,
									alignItems: "flex-start",
									paddingVertical: 12,
								}
							: undefined,
						disabled && styles.disabled,
						containerStyle,
					]}
				>
					{leftIconToUse &&
						(onLeftIconPress ? (
							<Pressable
								onPress={onLeftIconPress}
								disabled={disabled}
								style={({ pressed }) => [
									styles.iconLeft,
									isTextarea && styles.iconTopAligned,
									pressed && styles.iconPressed,
								]}
								hitSlop={8}
							>
								{leftIconToUse}
							</Pressable>
						) : (
							<View
								surface="transparent"
								style={[styles.iconLeft, isTextarea && styles.iconTopAligned]}
							>
								{leftIconToUse}
							</View>
						))}

					<TextInput
						ref={ref}
						editable={!disabled}
						placeholderTextColor={colors.textMuted}
						selectionColor={colors.primary}
						multiline={isTextarea}
						numberOfLines={rows}
						textAlignVertical={isTextarea ? "top" : "center"}
						keyboardType={keyboardType}
						value={displayValue}
						defaultValue={!isControlled ? defaultValue : undefined}
						onChangeText={handleChangeText}
						onContentSizeChange={(e) => {
							if (isTextarea) {
								setContentHeight(e.nativeEvent.contentSize.height);
							}
							props.onContentSizeChange?.(e);
						}}
						onFocus={(e) => {
							setIsFocused(true);
							onFocus?.(e);
						}}
						onBlur={(e) => {
							setIsFocused(false);
							onBlur?.(e);
						}}
						style={[
							styles.input,
							noWebOutline,
							{ fontFamily: FONT.regular },
							{ color: colors.text },
							isTextarea && {
								height: resolvedInputHeight,
								lineHeight: LINE_HEIGHT,
								minHeight: minInputHeight,
								maxHeight: maxInputHeight,
							},
							style,
						]}
						{...props}
					/>

					{rightIcon &&
						(onRightIconPress ? (
							<Pressable
								onPress={onRightIconPress}
								disabled={disabled}
								style={({ pressed }) => [
									styles.iconRight,
									isTextarea && styles.iconTopAligned,
									pressed && styles.iconPressed,
								]}
								hitSlop={8}
							>
								{rightIcon}
							</Pressable>
						) : (
							<View
								surface="transparent"
								style={[styles.iconRight, isTextarea && styles.iconTopAligned]}
							>
								{rightIcon}
							</View>
						))}

					{suffix && (
						<View
							surface="surface"
							style={[styles.suffix, { borderLeftColor: colors.border }]}
						>
							<Text style={[styles.suffixText, { color: colors.textMuted }]}>
								{suffix}
							</Text>
						</View>
					)}
				</View>
			</View>
		);
	},
);

Input.displayName = "Input";

const styles = StyleSheet.create({
	wrapper: {
		width: "100%",
	},
	label: {
		marginBottom: 6,
		marginLeft: 2,
	},
	container: {
		flexDirection: "row",
		alignItems: "center",
		width: "100%",
		height: 56,
		borderRadius: 12,
		borderWidth: 1.5,
		paddingHorizontal: 16,
		overflow: "hidden",
	},
	input: {
		flex: 1,
		height: "100%",
		fontSize: 14,
		fontWeight: "500",
	},
	iconLeft: {
		marginRight: 12,
	},
	iconRight: {
		marginLeft: 12,
	},
	iconTopAligned: {
		marginTop: 2,
	},
	disabled: {
		opacity: 0.5,
	},
	iconPressed: {
		opacity: 0.5,
	},
	suffix: {
		alignSelf: "stretch",
		justifyContent: "center",
		paddingHorizontal: 14,
		marginLeft: 12,
		marginRight: -16,
		borderLeftWidth: 1,
	},
	suffixText: {
		fontSize: 15,
		fontWeight: "600",
	},
});

export { Input };

export default Input;
