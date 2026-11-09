import {
	type CallEndedReason,
	getActiveCallSession,
} from "expo-callkit-telecom";
import { useCallStore } from "./call.store";
import { reportRemoteEnded } from "./callkit";
import { markCallCancelled } from "./ended-calls";

/** What the server sends when anyone hangs up. */
export type EndCallPush = {
	eventId: string;
	/** The id the ring came in under — tells us which call to dismiss. */
	serverCallId: string;
	reason: "ended" | "declined" | "missed" | "cancelled" | "answered";
	endedAt: string;
	metadata?: Record<string, string>;
};

/** The server's vocabulary is not the library's. */
const REASONS: Record<EndCallPush["reason"], CallEndedReason> = {
	ended: "remoteEnded",
	cancelled: "unanswered",
	missed: "unanswered",
	declined: "declinedElsewhere",
	// Another of this person's own devices picked up. The call is very much
	// still on; this one just has no part in it.
	answered: "answeredElsewhere",
};

// The same hangup arrives over more than one transport by design (socket, FCM
// data message, silent push). In memory is enough: it resets on a cold start,
// and the serverCallId check is the real guard.
const seenEventIds = new Set<string>();

// Chats this device has already reported a hangup for. Ending a system call
// emits CallEndedEvent, so without this the CallKit bridge would send a second
// request for a call the app itself just ended.
const endedChatIds = new Map<string, number>();
const END_CLAIM_MS = 10_000;

/** Claims the hangup for this chat, so only one request is sent. */
export function markCallEnded(chatId: string) {
	endedChatIds.set(chatId, Date.now());
}

// Chats this device answered. The "answered elsewhere" notice goes to every
// device the person has, this one included — it is a room, not a device list —
// so the one that answered has to recognise its own answer and keep the call.
const answeredChatIds = new Map<string, number>();
const ANSWER_CLAIM_MS = 60_000;

/** Claimed before the accept request, so the notice can never overtake it. */
export function markCallAnswered(chatId: string) {
	answeredChatIds.set(chatId, Date.now());
}

export function wasCallAnsweredHere(chatId: string) {
	const at = answeredChatIds.get(chatId);
	if (!at) return false;
	if (Date.now() - at > ANSWER_CLAIM_MS) {
		answeredChatIds.delete(chatId);
		return false;
	}
	return true;
}

/** Cleared when the call is over, so the next ring is judged on its own. */
export function clearCallAnswered(chatId: string) {
	answeredChatIds.delete(chatId);
}

/** True when this device already sent the hangup for this chat, recently. */
export function wasCallEndedHere(chatId: string) {
	const at = endedChatIds.get(chatId);
	if (!at) return false;
	if (Date.now() - at > END_CLAIM_MS) {
		endedChatIds.delete(chatId);
		return false;
	}
	return true;
}

function safeJson(value: string) {
	try {
		return JSON.parse(value);
	} catch {
		return null;
	}
}

export function parseEndCallPush(data: any): EndCallPush | null {
	if (!data || data.messageType !== "endCall") return null;
	// FCM sends a JSON string; the Expo silent push sends an object.
	const raw =
		typeof data.endCall === "string" ? safeJson(data.endCall) : data.endCall;
	if (!raw?.eventId || !raw?.serverCallId) return null;
	return {
		...raw,
		reason: raw.reason in REASONS ? raw.reason : "ended",
	} as EndCallPush;
}

/**
 * Tears the call down everywhere this device knows about it: the native call UI,
 * the app's call state, and any call screen that is open. Shared by the push
 * transports and the `end_call` socket event so there is one code path.
 */
export async function endCallLocally({
	serverCallId,
	chatId,
	reason = "remoteEnded",
}: {
	serverCallId?: string;
	chatId?: string;
	reason?: CallEndedReason;
}) {
	// Our own answer coming back to us. Every other device drops the ring;
	// this one is in the call.
	if (reason === "answeredElsewhere" && chatId && wasCallAnsweredHere(chatId)) {
		return;
	}
	// First thing, before any await: a ring reported over the socket is sitting
	// in a grace delay waiting for the push to beat it, and a caller who gives
	// up inside that window has no session for us to dismiss. Recording the
	// cancellation is the only thing that stops the ring arriving afterwards.
	markCallCancelled({ serverCallId, chatId });

	const incomingCall = useCallStore.getState().incomingCall;
	if (!chatId || incomingCall?.chatId === chatId) {
		useCallStore.getState().clearIncomingCall();
	}

	await reportRemoteEnded({ serverCallId, chatId, reason });

	// Always close the call screen. `declinedElsewhere` is only the CallKit
	// vocabulary for the log entry — the server sends "declined" when the other
	// party refused, and to the caller that means the call is over, not that it
	// is still running on some other device of theirs.
	useCallStore.getState().requestEnd(
		chatId,
		// CallKit's vocabulary, translated to what the person is told.
		reason === "declinedElsewhere"
			? "declined"
			: reason === "unanswered"
				? "unanswered"
				: "remoteEnded",
	);
}

/** `data` is the notification's data payload, from any transport. */
export async function handleEndCallPush(data: unknown) {
	const event = parseEndCallPush(data);
	if (!event) return;

	if (seenEventIds.has(event.eventId)) return;

	const session = await getActiveCallSession().catch(() => null);
	const ringServerCallId = session?.incomingCallEvent?.serverCallId;

	// Skip only when the ids positively identify a *different* call. A missing
	// id is not a different id, and bailing here leaves the phone ringing.
	if (ringServerCallId && ringServerCallId !== event.serverCallId) {
		console.warn(
			`[callkit] hangup push for ${event.serverCallId}; the ringing call is ${ringServerCallId}`,
		);
		return;
	}

	// Claimed only once we are going to act on it: consuming the id and then
	// bailing would make the other transports ignore the same hangup.
	seenEventIds.add(event.eventId);
	console.warn(`[callkit] hangup push - reason: ${event.reason}`);

	await endCallLocally({
		serverCallId: event.serverCallId,
		chatId:
			event.metadata?.chatId ??
			(session?.incomingCallEvent?.metadata?.chatId as string | undefined),
		reason: REASONS[event.reason],
	});
}
