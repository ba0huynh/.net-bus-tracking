import type { ConfigContext, ExpoConfig } from "expo/config";
import { ADMOB_APP_IDS } from "./admob.config";

/**
 * The EAS project. Its updates are served from `https://u.expo.dev/<id>`, and
 * `eas update` publishes to it — see docs/ota-updates.md.
 */
const EAS_PROJECT_ID = "958b6b37-15b1-43a5-ab71-f856bebb2f79";

// ── Codemagic Patch: OFF for now ───────────────────────────────────────────
// Over-the-air updates run on EAS Update instead. Patch comes back when EAS's
// free update limit is reached: uncomment this block and the plugin entry
// further down, then follow "Switching back to Codemagic Patch" in
// docs/ota-updates.md — the two cannot be in one app, so expo-updates and the
// `updates` / `runtimeVersion` settings at the bottom have to come out.
//
// /**
//  * The self-hosted Codemagic Patch server (dokploy: "codemagic patch").
//  *
//  * The API/dashboard and the artifact storage are separate hosts: updates are
//  * checked on `apiUrl` and downloaded from `downloadBaseUrl`, which is the
//  * public bucket and ends in the bucket's name.
//  *
//  * A deployment key says which channel a build listens to and is not a secret —
//  * it is baked into the app. One per platform: the manifest path does not
//  * include the platform, so sharing one would let iOS and Android releases
//  * overwrite each other. Each platform has a Production and a Staging
//  * deployment in the dashboard; override these with PATCH_ANDROID_DEPLOYMENT_KEY
//  * / PATCH_IOS_DEPLOYMENT_KEY when building for the other one.
//  */
// const PATCH = {
//   apiUrl: "https://ota.jobfling.com",
//   downloadBaseUrl: "https://ota-storage.jobfling.com/codemagic-patch",
//   // Android: Production.
//   androidDeploymentKey:
//     process.env.PATCH_ANDROID_DEPLOYMENT_KEY ??
//     "dep_cc4a93cbc5bc40ebb1fe0b0ea9b4815c",
//   // iOS: Staging. Switch to the iOS Production key before an App Store build.
//   iosDeploymentKey:
//     process.env.PATCH_IOS_DEPLOYMENT_KEY ??
//     "dep_0ac43b63b34f478aaff284f2baa63813",
// };
//

export default ({ config }: ConfigContext): ExpoConfig => {
	const scheme = "https";
	/**
	 * The hosted web build of the app, where share links point. Claimed for
	 * universal / app links so a shared job opens in the app when installed.
	 *
	 * Written here, not read from the `web_app_url` business setting the app
	 * gets at init: the domains an app may open are fixed when it is built.
	 * Keep the two in step — change the setting to a new domain and this has to
	 * follow in the next build, or links there open in the browser instead.
	 *
	 * Self-hosted — see the Dockerfile. A list, so a second domain can be claimed
	 * during a move; every host here must serve the .well-known files, since on
	 * Android 11 and older one host failing verification fails them all.
	 */
	const webAppHosts = ["app.jobfling.com"];
	return {
		...config,
		name: "JobFling",
		slug: "jobfling",
		version: "1.0.32",
		orientation: "portrait",
		icon: "./assets/icons/icon.png",
		scheme: "jobfling",
		userInterfaceStyle: "automatic",
		ios: {
			usesAppleSignIn: true,
			associatedDomains: webAppHosts.map((host) => `applinks:${host}`),

			infoPlist: {
				ITSAppUsesNonExemptEncryption: false,
				NSLocationWhenInUseUsageDescription:
					"Allow JobFling to use your location to find nearby jobs.", // add this

				NSPhotoLibraryUsageDescription:
					"Allow JobFling to access your photos to upload your CV and profile picture.",
				NSPhotoLibraryAddUsageDescription:
					"Allow JobFling to save job images to your library.",
				NSMicrophoneUsageDescription:
					"Allow JobFling to use your microphone for voice calls.",
			},
			supportsTablet: true,
			bundleIdentifier: "com.jobfling.jobfling",
			icon: {
				dark: "./assets/icons/ios-dark.png",
				light: "./assets/icons/ios-light.png",
				tinted: "./assets/icons/ios-tinted.png",
			},
		},
		// Expo web. Native-only packages are swapped for stand-ins in
		// metro.config.js, so calls, ads, maps and native Google sign-in are off.
		// `single` is a client-side SPA: the app is session- and API-driven, and
		// static rendering would run screens in Node without a window.
		web: {
			bundler: "metro",
			output: "single",
			// The rounded blue tile, as the website's favicon (website/public/logo/
			// favicon-192.png).
			favicon: "./assets/icons/favicon.png",
		},
		android: {
			googleServicesFile: "./google-services.json",
			// Only the web app is claimed. The website no longer serves the job,
			// list or share screens (it redirects them to the web app) and no
			// longer publishes assetlinks.json, so claiming it would fail
			// verification.
			intentFilters: [
				{
					action: "VIEW",
					autoVerify: true,
					data: webAppHosts.flatMap((host) => [
						{ scheme, host, pathPattern: "/chia-se-viec-lam/.*" },
						{ scheme, host, pathPattern: "/job/.*" },
						{ scheme, host, pathPattern: "/chat/invite/.*" },
					]),
					category: ["BROWSABLE", "DEFAULT"],
				},
			],
			softwareKeyboardLayoutMode: "pan",
			// White mark in the safe zone on the brand blue — the same tile as the
			// iOS icon. The monochrome layer is the same white shape: Android 13+
			// themed icons only read its alpha.
			adaptiveIcon: {
				backgroundColor: "#0A5BD3",
				foregroundImage: "./assets/icons/android-adaptive.png",
				monochromeImage: "./assets/icons/android-adaptive.png",
			},
			predictiveBackGestureEnabled: false,
			permissions: [
				"android.permission.RECORD_AUDIO",
				"android.permission.MODIFY_AUDIO_SETTINGS",
				// The AdMob SDK reads the advertising ID. Declared explicitly because
				// Play Console's advertising-ID declaration is answered "yes" and it
				// refuses releases whose manifest lacks it; without the permission the
				// id comes back as zeroes on Android 13+ and ad targeting stops working.
				"com.google.android.gms.permission.AD_ID",
			],
			package: "com.jobfling.jobfling",
		},
		plugins: [
			"expo-image",
			// Both asked for by `expo install --fix` on the SDK 58 upgrade.
			"expo-secure-store",
			"expo-status-bar",
			// Plays the clips workers attach to an application. A native module, so
			// it is only in builds made after it was added.
			"expo-video",
			// Declared because `expo-audio` needs it as a native peer and autolinking
			// will not pick up a package that is only hoisted. No `assets` option:
			// nothing here is embedded at build time, so the plugin is a no-op and is
			// present for the dependency, not for its config.
			"expo-asset",
			[
				"expo-callkit-telecom",
				{
					sounds: ["./assets/sounds/calls/vivo_classic.mp3"],
					defaultRingtoneIos: "vivo_classic.mp3",
					defaultRingtoneAndroid: "vivo_classic.mp3",
					// Native receiver for call events that arrive with no JS running —
					// see withEndCallReceiver.js.
					androidEventReceiver: "com.jobfling.jobfling.EndCallReceiver",
					microphonePermission:
						"Allow JobFling to use your microphone for voice calls.",
				},
			],
			"./withEndCallReceiver",
			// Background playback off: audio only previews notification sounds with
			// the app open, and leaving it on declared
			// FOREGROUND_SERVICE_MEDIA_PLAYBACK, which Google Play makes you justify.
			// Calls keep their iOS `audio` background mode via expo-callkit-telecom.
			["expo-audio", { enableBackgroundPlayback: false }],
			// Strips library-declared foreground-service permissions the app has no
			// feature for (media playback, screen sharing). Keeps PHONE_CALL.
			"./withoutUnusedForegroundServices",
			"expo-font",
			"expo-apple-authentication",
			"@react-native-community/datetimepicker",
			"expo-sharing",
			"./withModularHeaders",
			"./withGradleMemory",
			"./withLibraryBuildConfig",
			[
				"expo-build-properties",
				{
					ios: {
						useModularHeaders: true,
					},
					android: {
						// R8 in full mode: shrinks and renames the DEX code. Without it Play
						// reports the bundle as ~2% obfuscated and warns that visibility and
						// publishing may be limited (deadline Feb 2027 on the 1.0.22 bundle).
						//
						// `/android` is gitignored and listed in `.easignore`, so prebuild
						// regenerates it on every EAS build — setting this in
						// android/gradle.properties by hand is thrown away. It has to live here.
						//
						// Keep rules come from the libraries themselves, via
						// consumerProguardFiles: Agora keeps io.agora.**, and reanimated,
						// worklets, svg, expo-modules-core and expo-notifications each ship
						// their own. Play Services, MapLibre and RevenueCat rely on rules inside
						// their own AARs, which cannot be checked without building — so the first
						// minified build needs a smoke test on the internal track before promoting.
						enableMinifyInReleaseBuilds: true,
						// Resource shrinking stays off on purpose. It is a separate saving from
						// the DEX warning, and it breaks anything that looks a resource up by
						// name at runtime (getIdentifier), which RN and Expo both do for fonts
						// and icons. Not worth folding into the same change.
						enableShrinkResourcesInReleaseBuilds: false,
						extraProguardRules: [
							// Serialisation across the bridge and in the Agora and Play SDKs
							// reads these; stripping them gives silent nulls, not a crash.
							"-keepattributes Signature,InnerClasses,EnclosingMethod",
							"-keepattributes *Annotation*",
							// Play deobfuscates crash reports with the mapping file R8 uploads,
							// but line numbers still have to survive to be worth reading.
							"-keepattributes SourceFile,LineNumberTable",
							"-renamesourcefileattribute SourceFile",
							// expo-callkit-telecom: its ConnectionService and end-call receiver
							// are named in the manifest, which R8 honours, but the Telecom
							// framework also reaches them reflectively.
							"-keep class expo.modules.callkittelecom.** { *; }",
						].join("\n"),
					},
				},
			],
			// Codemagic Patch plugin — OFF while EAS Update is used (see the note at the top).
			// [
			//   // Over-the-air JS updates from our own Codemagic Patch server. Needs a
			//   // native build that includes it — an update only reaches builds made
			//   // after this was added — and only installs on a build whose app
			//   // `version` matches the release's target binary version.
			//   "@codemagic/react-native-patch",
			//   {
			//     ios: {
			//       apiUrl: PATCH.apiUrl,
			//       downloadBaseUrl: PATCH.downloadBaseUrl,
			//       deploymentKey: PATCH.iosDeploymentKey,
			//     },
			//     android: {
			//       apiUrl: PATCH.apiUrl,
			//       downloadBaseUrl: PATCH.downloadBaseUrl,
			//       deploymentKey: PATCH.androidDeploymentKey,
			//     },
			//   },
			// ],
			//
			[
				"react-native-google-mobile-ads",
				{
					...(ADMOB_APP_IDS.android
						? { androidAppId: ADMOB_APP_IDS.android }
						: {}),
					// Omitted rather than faked while unset — a bad GADApplicationIdentifier
					// crashes iOS on launch. See admob.config.ts.
					...(ADMOB_APP_IDS.ios ? { iosAppId: ADMOB_APP_IDS.ios } : {}),
					// Keeps the SDK off the startup path: it initialises on a background
					// thread and app measurement waits until ads are actually requested.
					optimizeInitialization: true,
					optimizeAdLoading: true,
					delayAppMeasurementInit: true,
				},
			],
			[
				// Sole owner of NSUserTrackingUsageDescription — the ads plugin can
				// write the same key, so only one of the two ever sets it.
				"expo-tracking-transparency",
				{
					userTrackingPermission:
						"Allow JobFling to use your activity to show you more relevant ads. You will see the same number of ads either way.",
				},
			],
			"@maplibre/maplibre-react-native",
			"expo-router",
			"expo-web-browser",
			[
				"expo-image-picker",
				{
					photosPermission:
						"Allow JobFling to access your photos to upload your CV and profile picture.",
					cameraPermission: "Allow JobFling to access your camera",
				},
			],
			[
				"expo-camera",
				{
					cameraPermission: "Allow JobFling to access your camera",
					microphonePermission: "Allow JobFling to access your microphone",
					recordAudioAndroid: false,
					barcodeScannerEnabled: false,
				},
			],
			[
				"@react-native-google-signin/google-signin",
				{
					iosUrlScheme:
						"com.googleusercontent.apps.980872265536-jgsh0f734u7o32joe2svo7fjh0l27kun",
				},
			],
			[
				"expo-splash-screen",
				{
					image: "./assets/icons/splash-light.png",
					imageWidth: 200,
					resizeMode: "contain",
					// Always light, like the app itself: its theme is light unless
					// the user picks dark in settings, and does not follow the phone.
					// A dark splash on a dark-mode phone faded into a white app.
					backgroundColor: "#ffffff",
				},
			],
			[
				"expo-location",
				{
					locationWhenInUsePermission:
						"Allow JobFling to use your location to find nearby jobs.",
				},
			],
			[
				"expo-notifications",
				{
					// White on transparent: Android draws notification icons from
					// their alpha alone, and tint them with `color`.
					icon: "./assets/icons/notification-icon.png",
					color: "#0A5BD3",
					// Copied into the app (iOS bundle, Android res/raw). One entry per sound in
					// features/notification-sound/notification-sound.catalog.ts, whose `file`
					// is this file's name — which must stay lowercase letters, digits and
					// underscores, as Android turns it into a resource name.
					sounds: [
						"./assets/sounds/notifications/correct_answer.wav",
						"./assets/sounds/notifications/message_pop.wav",
						"./assets/sounds/notifications/bell.wav",
						"./assets/sounds/notifications/happy_bells.wav",
						"./assets/sounds/notifications/magic_ring.wav",
						"./assets/sounds/notifications/marimba.wav",
						"./assets/sounds/notifications/positive.wav",
					],
					iosDisplayInForeground: true,
					/**
					 * Adds `remote-notification` to UIBackgroundModes on iOS.
					 *
					 * Off by default in expo-notifications, and without it
					 * `Notifications.registerTaskAsync` throws
					 * E_BACKGROUND_REMOTE_NOTIFICATIONS_DISABLED — which is what stopped
					 * the end-call task from registering. That task is how a hangup
					 * reaches the app when nothing is running: the server sends a silent
					 * content-available push, and iOS will only wake us for it with this
					 * mode set. Without it a call keeps ringing after the other side
					 * hangs up.
					 */
					enableBackgroundRemoteNotifications: true,
				},
			],
			[
				"expo-localization",
				{
					supportedLocales: {
						ios: ["en", "vi"],
						android: ["en", "vi"],
					},
				},
			],
		],

		experiments: {
			typedRoutes: true,
			reactCompiler: true,
		},
		// Over-the-air updates through EAS Update (`expo-updates`).
		//
		// An update only reaches builds with the same `runtimeVersion`; with this
		// policy that is the app `version` above. So: a JavaScript-only change can
		// go out with `eas update`, and anything that touches native code (a new
		// package, a changed plugin or permission) needs a new build and a new
		// `version` first — otherwise an update could land on a build that cannot
		// run it.
		runtimeVersion: { policy: "appVersion" },
		updates: {
			url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
			// Start at once with the bundle already on the phone; a newer one is
			// downloaded in the background and used from the next launch, so nobody
			// is restarted mid-shift or mid-call.
			fallbackToCacheTimeout: 0,
		},
		extra: {
			router: {},
			eas: {
				projectId: EAS_PROJECT_ID,
			},
		},
		owner: "jobfling",
	};
};
