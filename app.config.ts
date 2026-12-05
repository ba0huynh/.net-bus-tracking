import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * One app for every account type: passengers, drivers and admins. Which side
 * is shown is picked inside the app (see features/account-mode), not at build
 * time, so there is a single binary and a single web build.
 *
 * MapLibre is a native module: run a development build (`npx expo run:android`
 * / `run:ios`), not Expo Go. The web build uses maplibre-gl directly.
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
	...config,
	name: "Bus Tracking",
	slug: "bus-tracking",
	version: "1.0.0",
	orientation: "portrait",
	icon: "./assets/icons/icon.png",
	scheme: "bustracking",
	userInterfaceStyle: "light",
	ios: {
		supportsTablet: true,
		// Placeholder identifier: change it before the first store build.
		bundleIdentifier: "com.bustracking.app",
		infoPlist: {
			ITSAppUsesNonExemptEncryption: false,
			NSLocationWhenInUseUsageDescription:
				"Bus Tracking uses your location to show nearby stops and, for drivers, to share the bus position during a trip.",
		},
	},
	android: {
		package: "com.bustracking.app",
		softwareKeyboardLayoutMode: "pan",
		adaptiveIcon: {
			backgroundColor: "#005AC8",
			foregroundImage: "./assets/icons/android-adaptive.png",
			monochromeImage: "./assets/icons/android-adaptive.png",
		},
		predictiveBackGestureEnabled: false,
		permissions: [
			"android.permission.ACCESS_COARSE_LOCATION",
			"android.permission.ACCESS_FINE_LOCATION",
		],
	},
	// Client-side SPA: every screen reads from the API at runtime, so there is
	// nothing to render ahead of time.
	web: {
		bundler: "metro",
		output: "single",
		favicon: "./assets/icons/favicon.png",
	},
	plugins: [
		"expo-router",
		"expo-font",
		"expo-image",
		"expo-web-browser",
		"@maplibre/maplibre-react-native",
		// Turns BuildConfig on for library modules; MapLibre needs it.
		"./withLibraryBuildConfig",
		// Raises Gradle's heap so release builds don't run out of memory.
		"./withGradleMemory",
		[
			"expo-location",
			{
				locationWhenInUsePermission:
					"Bus Tracking uses your location to show nearby stops and, for drivers, to share the bus position during a trip.",
			},
		],
		[
			"expo-splash-screen",
			{
				image: "./assets/icons/splash-light.png",
				imageWidth: 200,
				resizeMode: "contain",
				backgroundColor: "#ffffff",
			},
		],
	],
	experiments: {
		typedRoutes: true,
		reactCompiler: true,
	},
	extra: {
		router: {},
		eas: {
			projectId: "5e6b7483-522d-46e9-bf9a-a08b7a9dca9e",
		},
	},
});
