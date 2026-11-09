import { router, Stack, usePathname } from "expo-router";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import LoadingScreen from "@/components/screens/Loading";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * Whatever the link pointed at is not a page in this app.
 *
 * Reached by a shared URL for a screen that has since moved or been removed, a
 * typo, or a link built for the website rather than the app. Until now there
 * was no `+not-found` route at all, so these landed on expo-router's bare
 * fallback — an unstyled, untranslated developer screen.
 *
 * Waits for the session before drawing: a deep link renders while the session
 * is still being restored, and a route that is only registered for signed-in
 * users would otherwise flash "not found" at someone who has access to it.
 */
export default function NotFoundScreen() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { state } = useAuth();
	const pathname = usePathname();

	if (state.isLoading) return <LoadingScreen />;

	return (
		<>
			<Stack.Screen options={{ title: t("screens.notFound.title") }} />
			<View surface="background" style={styles.container}>
				<Text style={styles.code}>404</Text>

				<Text variant="heading" style={styles.title}>
					{t("screens.notFound.title")}
				</Text>
				<Text variant="muted" style={styles.description}>
					{t("screens.notFound.description")}
				</Text>

				{/* The address itself, so a mistyped or truncated share link is
                    obvious rather than a mystery. */}
				{!!pathname && (
					<Text
						style={[styles.path, { color: colors.textMuted }]}
						numberOfLines={2}
					>
						{pathname}
					</Text>
				)}

				<View surface="transparent" style={styles.actions}>
					{router.canGoBack() && (
						<Button
							variant="outline"
							label={t("screens.notFound.back")}
							onPress={() => router.back()}
							style={styles.action}
						/>
					)}
					<Button
						label={t("screens.notFound.home")}
						onPress={() => router.replace("/")}
						style={styles.action}
					/>
				</View>
			</View>
		</>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 10,
		padding: 32,
	},
	code: { fontSize: 56, fontWeight: "800", opacity: 0.15 },
	title: { textAlign: "center" },
	description: { textAlign: "center", lineHeight: 22 },
	path: { fontSize: 12, textAlign: "center", marginTop: 4 },
	actions: { flexDirection: "row", gap: 12, marginTop: 20 },
	action: { minWidth: 130 },
});
