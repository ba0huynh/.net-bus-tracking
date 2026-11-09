import {
	addCallAnsweredListener,
	addSetMutedActionListener,
	getActiveCallSession,
	registerVoIPPush,
	useVoIPPushToken,
} from "expo-callkit-telecom";
import { router } from "expo-router";
import { useEffect } from "react";
import { useAuth } from "@/features/auth/hooks/auth.context";
import NotificationServices from "@/services/Notification";
import { useCallStore } from "./call.store";

/**
 * Bridges the system call UI to the app: registers for VoIP push so calls can
 * ring while the app is backgrounded or killed, and turns CallKit / Core-Telecom
 * actions (answer, hang up, mute) into navigation and call-store signals that
 * the call screen acts on.
 *
 * Mounted once, at the root.
 */
export default function useCallKitBridge() {
	const { token } = useAuth();
	const voipToken = useVoIPPushToken();

	useEffect(() => {
		try {
			registerVoIPPush();
		} catch (error) {
			console.warn("[callkit] VoIP registration unavailable", error);
		}
	}, []);

	// The backend needs this token to send the call push that wakes the device.
	useEffect(() => {
		if (!voipToken || !token) return;
		NotificationServices.postVoipToken({
			token,
			voipToken: voipToken.token,
			type: voipToken.type,
		});
	}, [voipToken, token]);

	useEffect(() => {
		const answered = addCallAnsweredListener(async ({ id, requestId }) => {
			const session = await getActiveCallSession();
			const chatId =
				(session?.incomingCallEvent?.metadata?.chatId as string | undefined) ??
				session?.incomingCallEvent?.serverCallId;

			useCallStore.getState().setSystemCall({ callId: id, requestId, chatId });
			if (!chatId) return;
			// `answered` tells the screen the user already accepted in the system UI.
			router.push(`/chat/${chatId}/call?mode=incoming&answered=1`);
		});

		// "The user hung up" is handled by `registerCallEndedListener`, from
		// index.js. It cannot live here: a call answered or declined from a
		// push starts the app cold, and this effect has not run yet.

		const muted = addSetMutedActionListener(({ isMuted, meta }) => {
			useCallStore
				.getState()
				.requestMute(isMuted, new Date(meta.timestamp).getTime());
		});

		return () => {
			answered.remove();
			muted.remove();
		};
	}, []);
}
