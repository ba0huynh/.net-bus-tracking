import { Platform } from "react-native";

/**
 * Build-time settings. Every EXPO_PUBLIC_* value is inlined into the bundle
 * when it is built, so changing one means restarting `expo start`.
 */
const webOrigin =
	Platform.OS === "web" && typeof window !== "undefined"
		? window.location.origin
		: "";

const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, "") || "";

const env = {
	/**
	 * The .NET backend. On web, an empty value uses the page origin, and so does
	 * development: the dev server forwards to the backend (dev-api-proxy.js).
	 */
	API_URL: __DEV__ && webOrigin ? webOrigin : configured || webOrigin,
	NODE_ENV: process.env.EXPO_PUBLIC_NODE_ENV,
	/** Geoapify API key, for walking paths on the journey map. Optional. */
	GEOAPIFY_KEY: process.env.EXPO_PUBLIC_GEOAPIFY_KEY ?? "",
};

export default env;
