import { isDevelopment } from "@/common/functions/isDevelopment";
import RootErrorBoundary from "@/components/root-error-boundary";
import useAnalyticsTracker from "@/features/analytics/analytics-tracker.hook";
import { AuthProvider } from "@/features/auth/hooks/auth.context";
import useCallKitBridge from "@/features/call/callkit.hook";
import { InitProvider } from "@/features/init/init.context";
import { useNotificationSoundStore } from "@/features/notification-sound/notification-sound.store";
import { QueryProvider } from "@/features/query/query.provider";
import { SocketProvider } from "@/features/socket/socket.context";
import { ClipboardProvider } from "@/hooks/contexts/clipboard.context";
import { KeyboardProvider } from "@/hooks/contexts/keyboard.context";
import { NotificationProvider } from "@/hooks/contexts/notification.context";
import { ThemeProvider, useTheme } from "@/hooks/contexts/theme.context";
import useDefaultScreenOptions from "@/hooks/useDefaultScreenOptions";
import ViewModeSelectView from "@/views/view-mode-select/view-mode-select-view";
import SellerTermsModal from "@/features/seller-terms/seller-terms-modal";
import "@/i18n/index";
import "@/common/web/no-focus-ring";
import "@/common/web/hide-scrollbars";
import "@/common/web/wheel-passthrough";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import * as Notifications from "expo-notifications";
import { ObserveRoot } from "expo-observe";
import {
	DefaultTheme,
	ThemeProvider as NavigationThemeProvider,
	Stack,
} from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo } from "react";
import { LogBox, Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Toast from "react-native-toast-message";
import DesktopShell from "@/components/desktop-shell";
import DownloadAppPrompt from "@/components/download-app-prompt";
import IncomingCallBanner from "@/components/incoming-call-banner";
import { toastConfig } from "@/components/toast-config";
import WebPushPrompt from "@/components/web-push-prompt";

LogBox.ignoreLogs([
	"props.pointerEvents is deprecated. Use style.pointerEvents",
]);
// Codemagic Patch is off while EAS Update is used — see docs/ota-updates.md.
// import { InstallMode, sync } from "@codemagic/react-native-patch";
import "react-native-reanimated";
import { useFonts } from "expo-font";
import { FONT_FILES } from "@/common/styles/font";

export const unstable_settings = {
	anchor: "(tabs)",
};

GoogleSignin.configure({
	webClientId:
		"980872265536-njlefgcarnqeer7ji7fm0nautfbs7i74.apps.googleusercontent.com",
	iosClientId:
		"980872265536-jgsh0f734u7o32joe2svo7fjh0l27kun.apps.googleusercontent.com",
});

Notifications.setNotificationHandler({
	handleNotification: async () => ({
		shouldPlaySound: true,
		shouldSetBadge: true,
		shouldShowBanner: true,
		shouldShowList: true,
	}),
});
function RootLayout() {
	// Nunito, loaded before anything is drawn so no screen flashes in the system
	// font first. The native splash is still up meanwhile, and the files are
	// bundled with the app, so this is a moment, not a wait. If they fail to load
	// the app carries on in the system font rather than not at all.
	const [fontsLoaded, fontError] = useFonts(FONT_FILES);
	if (!fontsLoaded && !fontError) return null;
	return (
		// Outermost on purpose: every provider below can throw while rendering, and
		// without a boundary above them React tears the whole tree down and leaves
		// a blank screen with no way out.
		<RootErrorBoundary>
			<NotificationProvider>
				<ThemeProvider>
					<AuthProvider>
						<QueryProvider>
							<SocketProvider>
								<InitProvider>
									<GestureHandlerRootView>
										<KeyboardProvider>
											<ClipboardProvider>
												<Stacks />
											</ClipboardProvider>
										</KeyboardProvider>
									</GestureHandlerRootView>
								</InitProvider>
							</SocketProvider>
						</QueryProvider>
					</AuthProvider>
				</ThemeProvider>
			</NotificationProvider>
		</RootErrorBoundary>
	);
}
function Stacks() {
	const { isDark, colors } = useTheme();
	// The navigator paints its own background behind every screen, grey by
	// default. A screen narrower than the window (a centered column on desktop)
	// would show it at both sides, so it is the app's own background instead.
	const navigationTheme = useMemo(
		() => ({
			...DefaultTheme,
			dark: isDark,
			colors: {
				...DefaultTheme.colors,
				background: colors.background,
				card: colors.background,
			},
		}),
		[isDark, colors.background],
	);
	// Ties CallKit / Core-Telecom actions to the app while it is running.
	useCallKitBridge();
	// Screen views and the signed-in user, sent to PostHog (off without a key).
	useAnalyticsTracker();
	// Restore the picked notification sound before any screen reads it.
	useEffect(() => {
		useNotificationSoundStore.getState().load();
	}, []);

	// Over-the-air updates: EAS Update (`expo-updates`) needs no code here. It
	// checks as the app opens, starts at once with the bundle already on the
	// phone, and uses a newer one it has downloaded from the next launch on.
	//
	// Codemagic Patch is off for now. To bring it back, uncomment this effect and
	// the import above — and see docs/ota-updates.md.
	// // Over-the-air JS updates (Codemagic Patch), checked once as the app opens.
	// // Not on web, which is a hosted build, and not while running from Metro: a
	// // development build already has the latest JS, and an installed update would
	// // only get in the way.
	// //
	// // An ordinary update waits for the next launch so it never restarts the app
	// // under someone mid-shift or mid-call; a mandatory one applies at once.
	// // `sync` does not throw — a failed check (offline, server down) just comes
	// // back as a status — and it also confirms the running bundle started fine,
	// // which is what lets a bad update roll itself back.
	// useEffect(() => {
	//   if (__DEV__ || Platform.OS === "web") return;
	//   void sync({
	//     installMode: InstallMode.ON_NEXT_RESTART,
	//     mandatoryInstallMode: InstallMode.IMMEDIATE,
	//   });
	// }, []);
	//

	return (
		<>
			{/* Desktop web: the sidebar for every screen, drawn once here. */}
			<NavigationThemeProvider value={navigationTheme}>
				<DesktopShell>
					<Stack
						screenOptions={{
							headerShown: false,
							animation: "fade",
						}}
					>
						<Stack.Screen name="employer" />
						{/* A folder now, so the application form can sit beside it at
	            /job/:id/apply — `[jobId].tsx` next to a `[jobId]/` folder is an
	            ambiguous pair for the router. */}
						<Stack.Screen name="job/[jobId]/index" />
						<Stack.Screen name="job/[jobId]/apply" />
						<Stack.Screen
							name="signin"
							options={{ ...useDefaultScreenOptions() }}
						/>
						<Stack.Screen
							name="signup"
							options={{ ...useDefaultScreenOptions() }}
						/>
						<Stack.Screen
							name="alerts"
							options={{ ...useDefaultScreenOptions() }}
						/>
						<Stack.Screen
							name="notifications/index"
							options={{ ...useDefaultScreenOptions() }}
						/>
						<Stack.Screen
							name="notifications/[id]"
							options={{ ...useDefaultScreenOptions() }}
						/>
						<Stack.Screen
							name="verification"
							options={{ ...useDefaultScreenOptions() }}
						/>
						<Stack.Screen
							name="verification-codes"
							options={{ ...useDefaultScreenOptions() }}
						/>
						<Stack.Screen
							name="change-password"
							options={{ ...useDefaultScreenOptions() }}
						/>
						<Stack.Screen
							name="suggestion"
							options={{ ...useDefaultScreenOptions() }}
						/>
						<Stack.Screen
							name="credit-topup"
							options={{ ...useDefaultScreenOptions() }}
						/>
						<Stack.Screen
							name="shift-history"
							options={{ ...useDefaultScreenOptions() }}
						/>
						<Stack.Screen
							name="support/index"
							options={{ ...useDefaultScreenOptions() }}
						/>
						<Stack.Screen
							name="support/new"
							options={{ ...useDefaultScreenOptions() }}
						/>
						<Stack.Screen
							name="support/[id]"
							options={{ ...useDefaultScreenOptions() }}
						/>
					</Stack>
				</DesktopShell>
			</NavigationThemeProvider>
			<StatusBar style={isDark ? "light" : "dark"} />
			{/* Renders over the navigation tree rather than in place of it, so its
          own router.replace has somewhere to land. Lives here, not in
          InitProvider, which would put a cycle between the feature and the
          view that drives it. */}
			<ViewModeSelectView />
			{/* "Cam kết của người đăng tin", shown before an employer's first job
          from any create path (ensureSellerTerms) — one instance for the app. */}
			<SellerTermsModal />
			{/* The web build's "get the app" invitation; the native app has no use for it. */}
			{/* A ringing call has no OS call screen in a browser, so the web says
          so itself. */}
			{Platform.OS === "web" && <IncomingCallBanner />}
			{Platform.OS === "web" && <DownloadAppPrompt />}
			{/* Asks to turn on browser notifications; nothing else ever does. */}
			{Platform.OS === "web" && <WebPushPrompt />}
			{/* Toast root. Without this nothing Toast.show() reports is ever drawn. */}
			<Toast config={toastConfig} />
		</>
	);
}
export default isDevelopment() ? RootLayout : ObserveRoot.wrap(RootLayout);
