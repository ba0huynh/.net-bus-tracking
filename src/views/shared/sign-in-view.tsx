import { router } from "expo-router";
import { BusFront, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import env from "@/../env";
import { errorMessage } from "@/api/client";
import Button from "@/components/ui/button";
import Text from "@/components/ui/text";
import { signIn } from "@/features/auth/session";
import { useTheme } from "@/hooks/contexts/theme.context";

/** Sign in with Google, through the backend (GET /auth/google/start). */
export default function SignInView() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const [busy, setBusy] = useState(false);

	const start = async () => {
		setBusy(true);
		try {
			const done = await signIn();
			if (done) {
				if (router.canGoBack()) router.back();
				else router.replace("/");
			}
		} catch (error) {
			Toast.show({
				type: "error",
				text1: t("auth.signInFailed"),
				text2: errorMessage(error, ""),
			});
		} finally {
			setBusy(false);
		}
	};

	return (
		<View
			style={[
				styles.root,
				{ backgroundColor: colors.background, paddingTop: insets.top },
			]}
		>
			<Pressable
				style={[styles.close, { top: insets.top + 12 }]}
				onPress={() =>
					router.canGoBack() ? router.back() : router.replace("/")
				}
				hitSlop={12}
				accessibilityLabel={t("common.close")}
			>
				<X size={26} color={colors.textMuted} />
			</Pressable>
			<View style={styles.center}>
				<View style={[styles.logo, { backgroundColor: colors.primary }]}>
					<BusFront size={44} color="#fff" />
				</View>
				<Text style={styles.title}>{t("app.name")}</Text>
				<Text variant="muted" style={styles.text}>
					{t("auth.welcome")}
				</Text>
				<Button
					size="lg"
					loading={busy}
					label={t("auth.continueWithGoogle")}
					onPress={start}
					style={{ alignSelf: "stretch" }}
				/>
				{env.USE_MOCK_API ? (
					<Text variant="caption" style={styles.text}>
						{t("auth.mockHint")}
					</Text>
				) : null}
				<Text variant="caption" style={styles.text}>
					{t("auth.guestHint")}
				</Text>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	root: { flex: 1 },
	close: { position: "absolute", right: 16, zIndex: 1 },
	center: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		padding: 24,
		gap: 14,
		maxWidth: 420,
		width: "100%",
		alignSelf: "center",
	},
	logo: {
		width: 88,
		height: 88,
		borderRadius: 26,
		alignItems: "center",
		justifyContent: "center",
	},
	title: { fontSize: 28, fontWeight: "800" },
	text: { textAlign: "center" },
});
