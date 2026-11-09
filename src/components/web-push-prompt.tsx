import { BellRing, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import { shadow } from "@/common/styles/shadow";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useNotification } from "@/hooks/contexts/notification.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

/** Seconds after sign-in before asking: long enough to have seen the app first. */
const DELAY_MS = 6_000;
const STORAGE_KEY = "jobfling:web-push-prompt";
/** "Later" asks again in a week. */
const SNOOZE_MS = 7 * 86_400_000;

/** localStorage, guarded: it throws in some private windows. */
const snoozedUntil = () => {
	try {
		return Number(globalThis.localStorage?.getItem(STORAGE_KEY) ?? 0);
	} catch {
		return 0;
	}
};
const snooze = () => {
	try {
		globalThis.localStorage?.setItem(
			STORAGE_KEY,
			String(Date.now() + SNOOZE_MS),
		);
	} catch {
		// The worst case is being asked again next visit.
	}
};

/**
 * Asks a signed-in person on the web whether to turn on browser notifications.
 *
 * A browser only shows its permission box for a tap on the page, and the app
 * never asks by itself, so without this nothing ever asks and no notification
 * is ever sent. The button here is that tap. A small card in the corner, not a
 * dialog: it must not stack on the "get the app" invitation. Mounted behind
 * `Platform.OS === "web"`.
 *
 * Only while notifications are off: not when already on, not once blocked (the
 * browser's own settings are the only way back), and not when this build has no
 * Firebase settings, where `webPushStatus` is "unsupported".
 */
export default function WebPushPrompt() {
	const { t } = useTranslate("view:webPush.prompt.");
	const { colors } = useTheme();
	const {
		state: { auth },
	} = useAuth();
	const { webPushStatus, enableWebPush } = useNotification();
	const [ready, setReady] = useState(false);
	const [dismissed, setDismissed] = useState(false);
	const [asking, setAsking] = useState(false);

	const signedIn = !!auth;
	useEffect(() => {
		if (!signedIn || webPushStatus !== "off" || snoozedUntil() > Date.now())
			return;
		const timer = setTimeout(() => setReady(true), DELAY_MS);
		return () => clearTimeout(timer);
	}, [signedIn, webPushStatus]);

	if (!signedIn || webPushStatus !== "off" || !ready || dismissed) return null;

	const later = () => {
		snooze();
		setDismissed(true);
	};
	const turnOn = async () => {
		setAsking(true);
		try {
			await enableWebPush();
		} finally {
			setAsking(false);
			// Allowed or blocked, the status changes and the card goes; closed
			// without an answer, it comes back next week rather than at once.
			snooze();
			setDismissed(true);
		}
	};

	return (
		<View
			surface="background"
			style={[
				styles.card,
				{ borderColor: colors.border },
				// Fixed to the window, not to whatever the page scrolls inside.
				{ position: "fixed" } as unknown as object,
			]}
		>
			<Pressable
				accessibilityRole="button"
				accessibilityLabel={t("later")}
				onPress={later}
				style={styles.close}
			>
				<X size={16} color={colors.textMuted} />
			</Pressable>
			<View surface="transparent" style={styles.heading}>
				<View
					surface="transparent"
					style={[styles.icon, { backgroundColor: colors.primarySubtle }]}
				>
					<BellRing size={18} color={colors.primary} />
				</View>
				<Text style={[styles.title, { color: colors.text }]}>{t("title")}</Text>
			</View>
			<Text variant="muted" style={styles.body}>
				{t("body")}
			</Text>
			<View surface="transparent" style={styles.actions}>
				<Button
					variant="outline"
					onPress={later}
					style={styles.action}
					disabled={asking}
				>
					{t("later")}
				</Button>
				<Button onPress={turnOn} loading={asking} style={styles.action}>
					{t("enable")}
				</Button>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	card: {
		right: 20,
		bottom: 20,
		width: 340,
		maxWidth: "92%",
		padding: 16,
		gap: 10,
		borderRadius: 16,
		borderWidth: 1,
		zIndex: 1000,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 8,
			opacity: 0.18,
			blur: 24,
		}),
	},
	close: { position: "absolute", top: 10, right: 10, padding: 4 },
	heading: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		paddingRight: 24,
	},
	icon: {
		width: 34,
		height: 34,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
	},
	title: { flex: 1, fontSize: 15, fontWeight: "700" },
	body: { fontSize: 13, lineHeight: 19 },
	actions: { flexDirection: "row", gap: 10, marginTop: 2 },
	action: { flex: 1 },
});
