// Learn more https://docs.expo.io/guides/customizing-metro
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const devApiProxy = require("./dev-api-proxy");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

config.resolver.unstable_enablePackageExports = true;

/**
 * Native-only packages, swapped for stand-ins when bundling for web.
 *
 * The app's own map (components/map/bus-map.web.tsx) uses maplibre-gl on web
 * and never imports the native package there. The shim is a safety net: if a
 * native-only import slips into shared code, web still bundles and shows a map
 * instead of failing on `codegenNativeComponent`.
 *
 * Metro reads this file once at start-up: restart `expo start` after editing.
 */
const WEB_SHIMS = {
	"@maplibre/maplibre-react-native": "maplibre-react-native.js",
};

const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
	if (platform === "web" && WEB_SHIMS[moduleName]) {
		return {
			type: "sourceFile",
			filePath: path.join(__dirname, "web-shims", WEB_SHIMS[moduleName]),
		};
	}
	return (defaultResolveRequest ?? context.resolveRequest)(
		context,
		moduleName,
		platform,
	);
};

// Web in development calls the backend through this dev server (see env.ts).
config.server.enhanceMiddleware = devApiProxy(process.env.EXPO_PUBLIC_API_URL);

module.exports = config;
