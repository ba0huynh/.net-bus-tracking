import { router, usePathname } from "expo-router";
import { Phone, PhoneOff } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, TouchableOpacity } from "react-native";
import ChatApi from "@/api/chat.api";
import { shadow } from "@/common/styles/shadow";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useCallStore } from "@/features/call/call.store";
import { markCallEnded } from "@/features/call/end-call-push";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

/**
 * "Someone is calling you", for the web build.
 *
 * On a phone the OS rings with its own call UI; in a browser there is none, so
 * a ringing call arrived with nothing to show for it. The socket already fills
 * `incomingCall` on every platform — this is the missing half of it.
 *
 * Answering hands over to the call screen, which does the accepting; declining
 * is the same teardown the call screen does, so the caller stops ringing.
 */
export default function IncomingCallBanner() {
	const incomingCall = useCallStore((state) => state.incomingCall);
	const clearIncomingCall = useCallStore((state) => state.clearIncomingCall);
	const { colors } = useTheme();
	const { t } = useTranslate("view:chatCall.");
	const pathname = usePathname();
	const [isDeclining, setIsDeclining] = useState(false);

	if (!incomingCall) return null;
	// Already on the call screen for this call: it shows the ring itself, and a
	// banner over the top of it would just be the same offer twice.
	if (pathname?.includes(`/chat/${incomingCall.chatId}/call`)) return null;

	const answer = () => {
		// answered=1: the banner is the accept, so the call screen connects
		// straight away instead of asking a second time.
		router.push(
			`/chat/${incomingCall.chatId}/call?mode=incoming&answered=1` as never,
		);
	};

	const decline = async () => {
		if (isDeclining) return;
		setIsDeclining(true);
		const { chatId, messageId } = incomingCall;
		clearIncomingCall();
		// Claimed before the request, like the call screen does, so the socket's
		// own end event is not answered with a second hangup.
		markCallEnded(chatId);
		try {
			await ChatApi.endCall({
				chatId,
				reason: "declined",
				serverCallId: messageId,
			});
		} catch {
			// The ring is gone from this device either way.
		} finally {
			setIsDeclining(false);
		}
	};

	return (
		<View
			surface="background"
			style={[styles.banner, { borderColor: colors.border }]}
		>
			<Image source={incomingCall.callerImage} style={styles.avatar} />
			<View surface="transparent" style={styles.text}>
				<Text style={[styles.label, { color: colors.textMuted }]}>
					{t("incomingCall")}
				</Text>
				<Text style={styles.name} numberOfLines={1}>
					{incomingCall.callerName}
				</Text>
			</View>

			<TouchableOpacity
				onPress={decline}
				activeOpacity={0.8}
				accessibilityRole="button"
				accessibilityLabel={t("decline")}
				style={[styles.action, { backgroundColor: colors.danger }]}
			>
				<PhoneOff size={18} color="#fff" />
			</TouchableOpacity>
			<TouchableOpacity
				onPress={answer}
				activeOpacity={0.8}
				accessibilityRole="button"
				accessibilityLabel={t("accept")}
				style={[styles.action, { backgroundColor: colors.success }]}
			>
				<Phone size={18} color="#fff" />
			</TouchableOpacity>
		</View>
	);
}

const styles = StyleSheet.create({
	banner: {
		position: "absolute",
		top: 16,
		// Centred with a cap rather than stretched: on a wide window a full-width
		// bar reads as a page header, not as a call.
		alignSelf: "center",
		maxWidth: 420,
		width: "92%",
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingHorizontal: 14,
		paddingVertical: 12,
		borderRadius: 16,
		borderWidth: 1,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 6,
			opacity: 0.18,
			blur: 16,
			elevation: 8,
		}),
		zIndex: 1000,
	},
	avatar: { width: 44, height: 44, borderRadius: 22 },
	text: { flex: 1, gap: 2 },
	label: { fontSize: 12, fontWeight: "600" },
	name: { fontSize: 15, fontWeight: "700" },
	action: {
		width: 42,
		height: 42,
		borderRadius: 21,
		alignItems: "center",
		justifyContent: "center",
	},
});
