import { Platform } from "react-native";

/**
 * Build-time settings. Every EXPO_PUBLIC_* value is inlined into the bundle
 * when it is built, so changing one means restarting `expo start`.
 */
const env = {
	/** The .NET backend. On web, an empty value uses the page origin. */
	API_URL:
		process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, "") ||
		(Platform.OS === "web" && typeof window !== "undefined"
			? window.location.origin
			: ""),
	NODE_ENV: process.env.EXPO_PUBLIC_NODE_ENV,
};

export default env;
