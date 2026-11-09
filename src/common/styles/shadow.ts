import { type ImageStyle, Platform, type ViewStyle } from "react-native";

/**
 * Only the shadow fields, so the result drops into an image style as readily
 * as a view style — a marker avatar carries one too, and `ViewStyle` as a
 * whole does not fit an `Image`.
 */
type ShadowStyle = Pick<
	ViewStyle & ImageStyle,
	| "shadowColor"
	| "shadowOffset"
	| "shadowOpacity"
	| "shadowRadius"
	| "elevation"
> & { boxShadow?: string };

type ShadowOptions = {
	color?: string;
	offsetX?: number;
	offsetY?: number;
	/** The blur radius — `shadowRadius` on native. */
	blur?: number;
	opacity?: number;
	/** Android's own elevation, ignored elsewhere. */
	elevation?: number;
};

/** `#abc` / `#aabbcc` plus an opacity, as the `rgba()` the web wants. */
function withOpacity(color: string, opacity: number) {
	const hex = color.trim();
	const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(hex);
	const long = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
	const parts = short
		? short.slice(1).map((c) => parseInt(c + c, 16))
		: long
			? long.slice(1).map((c) => parseInt(c, 16))
			: null;
	// Anything else — a named colour, an rgba(), a theme token — is passed
	// through as it is, with the opacity dropped rather than guessed at.
	if (!parts) return hex;
	return `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${opacity})`;
}

/**
 * One shadow, spelled the way each platform wants it.
 *
 * React Native Web deprecated the `shadow*` props in favour of CSS
 * `boxShadow`, and warns once for every one it sees. Native still takes
 * `shadow*` (and Android its own `elevation`), so the difference lives here
 * rather than in 40-odd stylesheets.
 *
 * Spread it into a style: `...shadow({ offsetY: 4, blur: 10, opacity: 0.1 })`.
 */
export function shadow({
	color = "#000",
	offsetX = 0,
	offsetY = 2,
	blur = 4,
	opacity = 0.1,
	elevation,
}: ShadowOptions = {}): ShadowStyle {
	if (Platform.OS === "web") {
		return {
			boxShadow: `${offsetX}px ${offsetY}px ${blur}px ${withOpacity(color, opacity)}`,
		};
	}
	return {
		shadowColor: color,
		shadowOffset: { width: offsetX, height: offsetY },
		shadowOpacity: opacity,
		shadowRadius: blur,
		...(elevation === undefined ? {} : { elevation }),
	};
}

/**
 * "No shadow here" — for a style that switches one off, such as a disabled
 * button. `shadowOpacity: 0` means nothing to the web, which reads boxShadow.
 */
export const noShadow: ShadowStyle =
	Platform.OS === "web"
		? { boxShadow: "none" }
		: { shadowOpacity: 0, elevation: 0 };

/** Ready-made elevations for floating UI on top of the map and in lists. */
export const shadows = {
	sm: shadow({ offsetY: 1, blur: 4, opacity: 0.12, elevation: 2 }),
	md: shadow({ offsetY: 3, blur: 10, opacity: 0.16, elevation: 5 }),
	lg: shadow({ offsetY: 6, blur: 18, opacity: 0.18, elevation: 10 }),
};
