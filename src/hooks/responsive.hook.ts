import { Platform, useWindowDimensions } from "react-native";

export const BREAKPOINTS = {
	phone: 0,
	tablet: 768,
	desktop: 768,
	largeDesktop: 1024,
} as const;

export type DeviceType = "phone" | "tablet" | "desktop";

/**
 * Centralized responsive breakpoints, device types, and platform checks.
 *
 * - `isDesktop`: `true` on web with viewport width >= 768px.
 * - `isTablet`: viewport width between 768px and 1024px.
 * - `isPhone`: viewport width < 768px.
 * - `isWide`: viewport width >= 768px regardless of platform.
 * - `isWideWeb`: alias for `isDesktop`.
 */
export default function useResponsive() {
	const { width, height } = useWindowDimensions();
	const os = Platform.OS;
	const isWeb = os === "web";
	const isIOS = os === "ios";
	const isAndroid = os === "android";

	const isDesktop = isWeb && width >= BREAKPOINTS.desktop;
	const isTablet =
		width >= BREAKPOINTS.tablet && width < BREAKPOINTS.largeDesktop;
	const isPhone = width < BREAKPOINTS.tablet;
	const isWide = width >= BREAKPOINTS.desktop;
	const isWideWeb = isDesktop;

	const deviceType: DeviceType = isDesktop
		? "desktop"
		: isTablet
			? "tablet"
			: "phone";

	return {
		width,
		height,
		os,
		isWeb,
		isIOS,
		isAndroid,
		isDesktop,
		isTablet,
		isPhone,
		isWide,
		isWideWeb,
		deviceType,
	};
}

export { useResponsive };
