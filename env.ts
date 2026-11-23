/**
 * Build-time settings. Every EXPO_PUBLIC_* value is inlined into the bundle
 * when it is built, so changing one means restarting `expo start`.
 */
const env = {
	/** The .NET backend, with scheme and no trailing slash: http://localhost:5000 */
	API_URL: (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, ""),
	NODE_ENV: process.env.EXPO_PUBLIC_NODE_ENV,
};

export default env;
