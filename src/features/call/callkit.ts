import * as Calls from "expo-callkit-telecom";
import { useCallStore } from "./call.store";
import {
	markCallCancelled,
	markSelfEnded,
	wasCallCancelled,
} from "./ended-calls";

/**
 * How long the socket path waits for the VoIP/FCM push to report a ring before
 * reporting it itself. Long enough that the push normally wins, short enough
 * that a missing push still rings while the caller is waiting.
 */
const PUSH_GRACE_MS = 1500;

/**
 * Thin wrapper over expo-callkit-telecom so the rest of the app can hand calls
 * to the OS without caring whether the native module is present — it is missing
 * in Expo Go and on web, where every call here becomes a no-op.
 */
async function guard<T>(run: () => Promise<T> | T) {
	try {
		return await run();
	} catch (error) {
		console.warn("[callkit]", error);
		return null;
	}
}

/**
 * Ends every session the OS is holding, not just the first.
 *
 * `getActiveCallSession` hands back one session and there is no API to list the
 * rest, so a second one — the push and the socket both reporting the same ring —
 * would survive a single end and keep the call UI on screen. Draining in a
 * bounded loop clears that without having to win the race that created it.
 */
async function endEverySession(end: (id: string) => Promise<void>) {
	for (let attempt = 0; attempt < 3; attempt++) {
		const session = await guard(() => Calls.getActiveCallSession());
		if (!session) return attempt;
		// Claimed before ending, not after: the OS emits CallEndedEvent for
		// this id, and the bridge has to recognise it as our own echo rather
		// than as the far side hanging up.
		markSelfEnded(session.id);
		markCallCancelled({
			serverCallId: session.incomingCallEvent?.serverCallId,
			chatId: session.incomingCallEvent?.metadata?.chatId as string | undefined,
		});
		await guard(() => end(session.id));
	}
	console.warn("[callkit] still had a call session after 3 rounds of ending");
	return 3;
}

/**
 * Tells the OS to ring. Used for the foreground socket path — a call arriving
 * while the app is killed is reported natively from the VoIP push instead.
 */
export async function reportIncomingCall({
	eventId,
	serverCallId,
	chatId,
	caller,
}: {
	eventId: string;
	/** What the hangup pushes match on — the id of the "calling" message. */
	serverCallId: string;
	chatId: string;
	caller: { id: string; displayName: string; avatarUrl?: string | null };
}) {
	// The push reports the same call natively and is the only path that works
	// when the app is killed, so it wins: this is a backstop for when no push
	// arrives. Waiting first means the two do not race into two sessions, which
	// would ring twice and leave one behind after the hangup.
	await new Promise((resolve) => setTimeout(resolve, PUSH_GRACE_MS));

	// A caller who gives up inside that window sends the hangup before the ring
	// was ever reported, so there is no session to dismiss and nothing else
	// stops this from ringing a call that is already over.
	if (wasCallCancelled({ serverCallId, chatId })) {
		console.warn(
			`[callkit] not ringing ${serverCallId} — it was cancelled while we waited for the push`,
		);
		return;
	}

	const existing = await guard(() => Calls.getActiveCallSession());
	if (existing) {
		console.warn(
			`[callkit] the push already reported this ring — not reporting ${serverCallId} again`,
		);
		return;
	}

	await guard(() =>
		Calls.reportIncomingCall({
			eventId,
			serverCallId,
			hasVideo: false,
			caller: {
				id: caller.id,
				displayName: caller.displayName,
				avatarUrl: caller.avatarUrl ?? undefined,
			},
			metadata: { chatId },
		}),
	);
}

/** Puts an outgoing call in the system UI (Recents, lock screen controls). */
export async function startOutgoingCall({
	chatId,
	name,
}: {
	chatId: string;
	name: string | null;
}) {
	const id = await guard(() =>
		Calls.startOutgoingCall(
			{ id: chatId, displayName: name ?? undefined },
			{ hasVideo: false },
		),
	);
	if (id) useCallStore.getState().setSystemCall({ callId: id, chatId });
	return id;
}

/** Media is flowing — stop the system UI showing "connecting". */
export async function reportConnected() {
	const systemCall = useCallStore.getState().systemCall;
	if (!systemCall) return;
	if (systemCall.requestId) {
		await guard(() =>
			Calls.fulfillIncomingCallConnected(systemCall.requestId!),
		);
		return;
	}
	await guard(() => Calls.reportOutgoingCallConnected(systemCall.callId));
}

/** The id the ring came in under, when the OS has a session for it. */
export async function getActiveServerCallId() {
	const session = await guard(() => Calls.getActiveCallSession());
	return session?.incomingCallEvent?.serverCallId;
}

/**
 * Who is calling, according to the OS. A call that rang while the app was killed
 * never touched the socket or the chat store, so the push payload the system
 * kept is the only place the caller's name and avatar exist.
 */
export async function getActiveCallPeer() {
	const session = await guard(() => Calls.getActiveCallSession());
	const caller = session?.incomingCallEvent?.caller;
	if (!caller) return null;
	return {
		name: caller.displayName ?? null,
		image: caller.avatarUrl ?? null,
	};
}

/**
 * Hangs up the system call when the user ends it inside the app.
 *
 * The store only holds an id for a call that was *answered* here, so a call
 * still ringing has nothing in it — while CallKit / Core-Telecom is very much
 * showing it. Falling back to the OS session is what lets an in-app decline
 * take the ring down.
 */
export async function endSystemCall() {
	const systemCall = useCallStore.getState().systemCall;
	useCallStore.getState().setSystemCall(null);

	if (systemCall?.callId) {
		markSelfEnded(systemCall.callId);
		markCallCancelled({ chatId: systemCall.chatId });
		await guard(() => Calls.endCall(systemCall.callId));
	}

	// Anything the OS still holds — including a duplicate report of the same
	// ring — goes too, so an in-app decline always clears the call UI.
	await endEverySession((id) => Calls.endCall(id));
}

/**
 * The call ended on the other side. Reported rather than ended so the OS logs
 * the right reason, and so the app does not tell the server to end a call the
 * other party already ended.
 *
 * Reads the id from the OS rather than the store: a call that is still ringing
 * was never answered here, so `systemCall` is empty — but the native UI is up
 * and is exactly what needs dismissing.
 *
 * `serverCallId` scopes it to one call; without it the active call is ended.
 */
export async function reportRemoteEnded({
	serverCallId,
	chatId,
	reason = "remoteEnded",
}: {
	serverCallId?: string;
	chatId?: string;
	reason?: Calls.CallEndedReason;
} = {}) {
	// Read before clearing: this is the id of a call answered on this device,
	// and the fallback when the OS has no active session to hand back.

	console.log("reportRemoteEnded", serverCallId, chatId, reason);

	const answeredCallId = useCallStore.getState().systemCall?.callId;
	useCallStore.getState().setSystemCall(null);

	const session = await guard(() => Calls.getActiveCallSession());

	// Skip only when the ids positively identify a *different* call — a newer
	// one is up and dismissing it would drop a live call. If either side has no
	// id to compare, tear down anyway: only one call can be active at a time,
	// and a call notification that will not go away is the worse failure.
	const event = session?.incomingCallEvent;
	const sessionChatId =
		(event?.metadata?.chatId as string | undefined) ?? event?.serverCallId;

	if (
		serverCallId &&
		event?.serverCallId &&
		event.serverCallId !== serverCallId
	) {
		// Worth seeing in a log: if these ids should have matched, the ring and
		// the hangup are not talking about the same call and the notification
		// stays up.
		console.warn(
			`[callkit] ignoring hangup for ${serverCallId}; the active call is ${event.serverCallId}`,
		);
		return;
	}
	if (chatId && sessionChatId && sessionChatId !== chatId) {
		console.warn(
			`[callkit] ignoring hangup for chat ${chatId}; the active call is ${sessionChatId}`,
		);
		return;
	}

	if (!session && answeredCallId) {
		// The OS has nothing to hand back but this device answered the call, so
		// its ongoing UI may still be up.
		//
		// Claimed like the loop below does: this emits CallEndedEvent too, and
		// an unclaimed echo here would read as a fresh remote hangup and close
		// whatever call had opened by the time it landed.
		markSelfEnded(answeredCallId);
		await guard(() => Calls.reportCallEnded(answeredCallId, reason));
		return;
	}

	const ended = await endEverySession((id) =>
		Calls.reportCallEnded(id, reason),
	);
	if (ended === 0) {
		console.warn("[callkit] no call to end — a notification may be stuck");
	}
}
