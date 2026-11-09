import { Platform } from "react-native";

/**
 * Whether an `Animated` value may be driven off the JS thread.
 *
 * There is no native animation module in the web build, so asking for one only
 * earns a warning before it falls back to JS anyway. Everywhere else the
 * native driver is what keeps an animation smooth while JS is busy.
 *
 * Only for animations of transform and opacity — anything animating layout or
 * colour has to stay on the JS thread on every platform.
 */
export const USE_NATIVE_DRIVER = Platform.OS !== "web";
