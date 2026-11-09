import "@/i18n";
import "@/common/web/no-focus-ring";
import "@/common/web/hide-scrollbars";
import "@/common/web/wheel-passthrough";
import "react-native-reanimated";
import { useFonts } from "expo-font";
import {
	DefaultTheme,
	ThemeProvider as NavigationThemeProvider,
	Stack,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo } from "react";
import { LogBox } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Toast from "react-native-toast-message";
import { FONT_FILES } from "@/common/styles/font";
import DesktopShell from "@/components/desktop-shell";
import RootErrorBoundary from "@/components/root-error-boundary";
import { toastConfig } from "@/components/toast-config";
import SessionEffects from "@/features/auth/session-effects";
import { QueryProvider } from "@/features/query/query.provider";
import { KeyboardProvider } from "@/hooks/contexts/keyboard.context";
import { ThemeProvider, useTheme } from "@/hooks/contexts/theme.context";

LogBox.ignoreLogs([
	"props.pointerEvents is deprecated. Use style.pointerEvents",
]);

export default function RootLayout() {
	// Nunito is bundled, so this is a moment behind the splash, not a wait. If
	// it fails the app carries on in the system font.
	const [fontsLoaded, fontError] = useFonts(FONT_FILES);
	const ready = fontsLoaded || !!fontError;

	useEffect(() => {
		if (ready) SplashScreen.hideAsync().catch(() => {});
	}, [ready]);

	if (!ready) return null;
	return (
		<RootErrorBoundary>
			<ThemeProvider>
				<QueryProvider>
					<GestureHandlerRootView style={{ flex: 1 }}>
						<KeyboardProvider>
							<AppStack />
						</KeyboardProvider>
					</GestureHandlerRootView>
				</QueryProvider>
			</ThemeProvider>
		</RootErrorBoundary>
	);
}

function AppStack() {
	const { isDark, colors } = useTheme();
	const navigationTheme = useMemo(
		() => ({
			...DefaultTheme,
			dark: isDark,
			colors: {
				...DefaultTheme.colors,
				background: colors.background,
				card: colors.background,
				text: colors.text,
				border: colors.border,
				primary: colors.primary,
			},
		}),
		[isDark, colors],
	);

	return (
		<>
			<SessionEffects />
			<NavigationThemeProvider value={navigationTheme}>
				<DesktopShell>
					{/* Each side is its own tab group; detail screens sit on top. */}
					<Stack screenOptions={{ headerShown: false, animation: "default" }}>
						<Stack.Screen name="(passenger)" options={{ animation: "fade" }} />
						<Stack.Screen name="driver" options={{ animation: "fade" }} />
						<Stack.Screen name="admin" options={{ animation: "fade" }} />
						<Stack.Screen name="signin" options={{ presentation: "modal" }} />
					</Stack>
				</DesktopShell>
			</NavigationThemeProvider>
			<StatusBar style={isDark ? "light" : "dark"} />
			<Toast config={toastConfig} />
		</>
	);
}
