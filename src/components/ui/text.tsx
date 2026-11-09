import {
	Text as RNText,
	StyleSheet,
	type TextProps,
	type TextStyle,
} from "react-native";
import type { ReactNode } from "react";
import { normalizeFancyText } from "@/common/functions/fancy-text";
import { withFont } from "@/common/styles/font";
import { useTheme } from "@/hooks/contexts/theme.context";

type Variant =
	| "default"
	| "muted"
	| "primary"
	| "heading"
	| "subheading"
	| "caption"
	| "error"
	| "label";

interface Props extends TextProps {
	variant?: Variant;
}

// Styled Unicode letters ("𝐓𝐮𝐲𝐞̂𝐧") have no glyphs in the app's fonts.
const plainChildren = (children: ReactNode): ReactNode =>
	typeof children === "string"
		? normalizeFancyText(children)
		: Array.isArray(children)
			? children.map(plainChildren)
			: children;

export default function Text({
	variant = "default",
	style,
	children,
	...props
}: Props) {
	const { colors } = useTheme();

	const variantStyles: Record<Variant, TextStyle> = {
		default: {
			color: colors.text,
			fontSize: 16,
		},
		muted: {
			color: colors.textMuted,
			fontSize: 16,
		},
		primary: {
			color: colors.primary,
			fontSize: 16,
		},
		heading: {
			color: colors.text,
			fontSize: 24,
		},
		subheading: {
			color: colors.text,
			fontSize: 18,
		},
		error: {
			color: colors.danger,
			fontSize: 12,
		},
		caption: {
			color: colors.textMuted,
			fontSize: 12,
		},
		label: {
			color: colors.text,
			fontSize: 13,
			fontWeight: "600",
		},
	};

	// In Nunito: the file that matches the variant's or the caller's fontWeight.
	const flattenedStyle = withFont(
		StyleSheet.flatten([variantStyles[variant], style]),
	);

	return (
		<RNText style={flattenedStyle} {...props}>
			{plainChildren(children)}
		</RNText>
	);
}
