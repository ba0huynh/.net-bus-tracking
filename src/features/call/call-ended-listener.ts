import { addCallEndedListener } from "expo-callkit-telecom";
import ChatApi from "@/api/chat.api";
import useAuthStore from "@/features/auth/hooks/auth.store";
import storageHelper from "@/helpers/storage.helper";
import { useCallStore } from "./call.store";
import { wasCallEndedHere } from "./end-call-push";
import { markCallCancelled, wasSelfEnded } from "./ended-calls";

/** Same key `InitProvider` restores the session from. */
const TOKEN_KEY = "auth_token";

/**
 * The session token, from the store or — on a cold start, before the session
 * has been restored — from storage.
 *
 * `ChatApi.endCall` requires auth, and `fetchApi` answers a missing token by
 * opening the auth modal and returning a promise that never settles. On the
 * path this listener exists for, that is exactly the state the app is in.
 */
async function resolveToken() {
	const fromStore = useAuthStore.getState().auth?.session.token;
	if (fromStore) return fromStore;
	try {
		return await storageHelper.get(TOKEN_KEY);
	} catch {
		return null;
	}
}

/**
 * The single funnel for "the user hung up" — the lock screen, the CallKit UI,
 * the Telecom notification, or the End button inside the app, which goes
 * through the system too.
 *
 * Registered at module scope rather than from a React effect. A call answered
 * or declined from a VoIP push starts the app cold, and the user can hang up
 * well before React has mounted; a listener attached in an effect is not there
 * yet, the server is never told, and the *caller* is left ringing with no way
 * to know the call is over. That is the bug this placement exists to fix, so
 * keep it out of the component tree — see index.js.
 */
export function registerCallEndedListener() {
	return addCallEndedListener(({ id, session }) => {
		const chatId =
			(session?.incomingCallEvent?.metadata?.chatId as string | undefined) ??
			session?.incomingCallEvent?.serverCallId ??
			useCallStore.getState().systemCall?.chatId ??
			useCallStore.getState().incomingCall?.chatId;

		// Ending a system call makes the OS emit this same event. Acting on our
		// own echo tore down whatever call was on screen — and since the app
		// ends up to three sessions per hangup, the echoes can land after a
		// redial has already opened, which is what made the next call drop the
		// instant it started.
		if (wasSelfEnded(id)) {
			useCallStore.getState().setSystemCall(null);
			return;
		}

		markCallCancelled({
			serverCallId: session?.incomingCallEvent?.serverCallId,
			chatId,
		});

		useCallStore.getState().setSystemCall(null);
		useCallStore.getState().clearIncomingCall();
		// Scoped to the chat that actually ended. Unscoped, this read as "close
		// whatever call is on screen", so a late event could close a different
		// call than the one it belonged to.
		useCallStore.getState().requestEnd(chatId);

		// The app's own hangup already sent this — do not send it twice.
		if (!chatId || wasCallEndedHere(chatId)) return;

		(async () => {
			const token = await resolveToken();
			if (!token) {
				console.warn(
					"[callkit] hung up with no session token — the other side will ring until the server times the call out",
				);
				return;
			}
			// Passed explicitly rather than left to the store: on a cold start
			// the store is still empty and the request would hang.
			await ChatApi.endCall({ chatId, token }).catch(() => {
				// The call is over on this device either way.
			});
		})();
	});
}
