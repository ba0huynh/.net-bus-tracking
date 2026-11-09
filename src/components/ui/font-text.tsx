import { forwardRef } from "react";
import type { TextInstance } from "react-native";
import { Text as RNText, StyleSheet, type TextProps } from "react-native";
import { withFont } from "@/common/styles/font";

/**
 * React Native's `Text` in Nunito, and otherwise exactly it.
 *
 * For the places that want the platform component's own defaults — colour,
 * size — rather than `ui/text`'s variants, which set both. Picks the font file
 * that matches the style's `fontWeight`; see `withFont`.
 */
const FontText = forwardRef<TextInstance, TextProps>(function FontText(
	{ style, ...props },
	ref,
) {
	return (
		<RNText ref={ref} style={withFont(StyleSheet.flatten(style))} {...props} />
	);
});

export { FontText as Text };
export default FontText;
