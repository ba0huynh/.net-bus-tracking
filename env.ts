/**
 * Build-time settings. Every EXPO_PUBLIC_* value is inlined into the bundle
 * when it is built, so changing one means restarting `expo start`.
 */
const env = {
	/** The .NET backend, with scheme and no trailing slash: http://localhost:5000 */
	API_URL: (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, ""),
	/**
	 * "true" answers every request from the in-app mock backend
	 * (src/api/mock) instead of the network. For working on screens before the
	 * backend exists, or without one running.
	 */
	USE_MOCK_API: process.env.EXPO_PUBLIC_USE_MOCK_API === "true",
	NODE_ENV: process.env.EXPO_PUBLIC_NODE_ENV,
};

export default env;
