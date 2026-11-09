import type { TextStyle } from "react-native";

/**
 * The app's typeface: Nunito, the same face as the wordmark.
 *
 * Loaded at start-up by the root layout (`useFonts(FONT_FILES)`), under the
 * names below. React Native cannot pick a weight out of one font family the
 * way a browser does — each weight is its own file under its own name — so a
 * style's `fontWeight` is turned into the name of the matching file by
 * `withFont`, and then dropped: on Android a `fontWeight` kept on top of a
 * family that is already bold bolds it a second time.
 *
 * Only the weights the app uses. Italics are left to the platform to slant.
 */
export const FONT_FILES = {
	"Nunito-Regular": require("../../../assets/fonts/Nunito-Regular.ttf"),
	"Nunito-Medium": require("../../../assets/fonts/Nunito-Medium.ttf"),
	"Nunito-SemiBold": require("../../../assets/fonts/Nunito-SemiBold.otf"),
	"Nunito-Bold": require("../../../assets/fonts/Nunito-Bold.ttf"),
	"Nunito-ExtraBold": require("../../../assets/fonts/Nunito-ExtraBold.ttf"),
} as const;

export const FONT = {
	regular: "Nunito-Regular",
	medium: "Nunito-Medium",
	semiBold: "Nunito-SemiBold",
	bold: "Nunito-Bold",
	extraBold: "Nunito-ExtraBold",
} as const;

const FAMILY_BY_WEIGHT: Record<string, string> = {
	normal: FONT.regular,
	"100": FONT.regular,
	"200": FONT.regular,
	"300": FONT.regular,
	"400": FONT.regular,
	"500": FONT.medium,
	"600": FONT.semiBold,
	"700": FONT.bold,
	bold: FONT.bold,
	"800": FONT.extraBold,
	"900": FONT.extraBold,
};

/**
 * A text style with Nunito applied: the family that matches its `fontWeight`
 * (regular when it has none), and no `fontWeight` left.
 *
 * A style that names its own `fontFamily` — monospace in the error screen, say
 * — is left exactly as it is.
 */
export function withFont(style: TextStyle | null | undefined): TextStyle {
	const flat = style ?? {};
	if (flat.fontFamily) return flat;
	return {
		...flat,
		fontFamily:
			FAMILY_BY_WEIGHT[String(flat.fontWeight ?? "400")] ?? FONT.regular,
		fontWeight: undefined,
	};
}
