import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import {
	ChannelProfileType,
	ClientRoleType,
	createAgoraRtcEngine,
	type IRtcEngine,
	type IRtcEngineEventHandler,
} from "react-native-agora";
import ChatApi, { CallEndedError } from "@/api/chat.api";
import { useAuth } from "@/features/auth/hooks/auth.context";
import requestMicrophonePermission from "@/features/call/call.permission";
import { type CallEndReason, useCallStore } from "@/features/call/call.store";
import {
	endSystemCall,
	getActiveCallPeer,
	getActiveServerCallId,
	reportConnected,
	reportRemoteEnded,
	startOutgoingCall,
} from "@/features/call/callkit";
import {
	clearCallAnswered,
	markCallAnswered,
	markCallEnded,
} from "@/features/call/end-call-push";
import {
	joinWebCall,
	type WebCallEngine,
} from "@/features/call/web-call-engine";
import { useChatRoomStore } from "@/features/chat/stores/chat-room.store";

/**
 * incoming   — the other side is calling, waiting for accept/decline
 * connecting — asking for the mic and fetching the Agora credentials
 * calling    — we are in the channel, waiting for the other side to join
 * active     — both sides are in the channel, the timer runs
 */
export type CallStatus = "incoming" | "connecting" | "calling" | "active";

/**
 * How long the screen stays up after the other side ends the call.
 *
 * Long enough to read why it stopped — hung up, refused, or never answered —
 * and short enough that nobody has to dismiss it.
 */
const ENDED_NOTICE_MS = 1500;

/** Longer than the server's 45s ring timeout, so the server normally wins. */
const RING_TIMEOUT_MS = 60_000;

export const formatCallDuration = (totalSeconds: number) => {
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};

export default function useChatCallView() {
	const { chatId, mode, answered } = useLocalSearchParams<{
		chatId: string;
		mode?: "incoming";
		/** Set when the user already accepted in the system call UI. */
		answered?: string;
	}>();

	const {
		state: { isLoading: isLoadingAuth },
		token,
	} = useAuth();
	const chatRoom = useChatRoomStore((state) => state.chats).find(
		(c) => c.id === chatId,
	);
	const incomingCall = useCallStore((state) => state.incomingCall);

	// Who is calling, from whichever source this launch has. A ring that arrived
	// while the app was killed has neither the chat nor the socket message, so
	// the OS call session is the fallback — it still holds the push payload.
	const [systemPeer, setSystemPeer] = useState<{
		name: string | null;
		image: string | null;
	} | null>(null);

	const ringPeer = incomingCall?.chatId === chatId ? incomingCall : null;
	const peerName =
		chatRoom?.name ?? ringPeer?.callerName ?? systemPeer?.name ?? null;
	const peerImage =
		chatRoom?.image ?? ringPeer?.callerImage ?? systemPeer?.image ?? null;

	useEffect(() => {
		if (chatRoom || ringPeer) return;
		getActiveCallPeer().then((peer) => {
			if (peer) setSystemPeer(peer);
		});
	}, [chatRoom, ringPeer]);

	// Never decide "this is an outgoing call" from the absence of a route param.
	// Answering from the system UI on a cold start races the router, and a
	// missing `mode` there would place a brand-new call to the person who is
	// already calling us. The store is set by the answered listener before it
	// navigates, so it is the reliable half of this.
	const systemCall = useCallStore((state) => state.systemCall);
	const answeredInSystemUi =
		!!systemCall?.requestId &&
		(!systemCall.chatId || systemCall.chatId === chatId);

	const isIncoming = mode === "incoming" || answeredInSystemUi || !!ringPeer;
	const isAnswered = answered === "1" || answeredInSystemUi;

	const [status, setStatus] = useState<CallStatus>(
		isIncoming && !isAnswered ? "incoming" : "connecting",
	);
	const [isMuted, setIsMuted] = useState(false);
	const [isSpeakerOn, setIsSpeakerOn] = useState(false);
	const [duration, setDuration] = useState(0);
	const [error, setError] = useState<string | null>(null);
	/** Set once the other side ended it: shown briefly before the screen goes. */
	const [endedReason, setEndedReason] = useState<CallEndReason | null>(null);
	const leaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	// The web has no native engine — see web-call-engine. Only one of these is
	// ever set, chosen by platform.
	const isWeb = Platform.OS === "web";
	const webEngineRef = useRef<WebCallEngine | null>(null);
	const engineRef = useRef<IRtcEngine | null>(null);
	const handlerRef = useRef<IRtcEngineEventHandler | null>(null);
	// Guards against a late callback touching an engine we already released.
	const isLeavingRef = useRef(false);

	function releaseEngine() {
		const webEngine = webEngineRef.current;
		if (webEngine) {
			webEngineRef.current = null;
			webEngine.leave();
		}
		const engine = engineRef.current;
		if (!engine) return;
		engineRef.current = null;
		if (handlerRef.current) {
			engine.unregisterEventHandler(handlerRef.current);
			handlerRef.current = null;
		}
		engine.leaveChannel();
		engine.release();
	}

	function leaveScreen() {
		if (router.canGoBack()) router.back();
		else router.replace(`/chat/${chatId}`);
	}

	/**
	 * Says why the call stopped, then closes.
	 *
	 * Both ends arrive by their own route — the socket/push hangup, and Agora
	 * noticing the other side left the channel — and each used to close the
	 * screen on the spot from wherever it fired. Going through here is what
	 * makes "they hung up" as visible as "they declined".
	 */
	function finishWithNotice(reason: CallEndReason) {
		isLeavingRef.current = true;
		releaseEngine();
		setEndedReason(reason);
		if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
		leaveTimeoutRef.current = setTimeout(leaveScreen, ENDED_NOTICE_MS);
	}

	/** Ends the call everywhere it is known about: server, OS, and app state. */
	async function hangUpCall(reason: "ended" | "declined" = "ended") {
		console.warn(`[call] hanging up - reason: ${reason}, status: ${status}`);
		isLeavingRef.current = true;
		useCallStore.getState().clearIncomingCall();

		// Pin the hangup to this exact call so a cancel-then-redial cannot end
		// the wrong one. Only an incoming call has an id here; for an outgoing
		// one the server resolves it from its own call state.
		const serverCallId = await getActiveServerCallId();

		// Claim the hangup before ending the system call: doing so emits
		// CallEndedEvent, and the bridge would otherwise send a second request.
		markCallEnded(chatId);
		endSystemCall();

		// Always tell the server. Without this the other side keeps ringing —
		// it is the only thing that cancels their call notification.
		try {
			await ChatApi.endCall({ chatId, reason, serverCallId });
		} catch {
			// The call is over locally either way.
		}
	}

	/**
	 * "start"  — we are placing the call (POST)
	 * "accept" — we are answering one that is already ringing (PUT)
	 */
	async function connect(kind: "start" | "accept") {
		if (engineRef.current || isLeavingRef.current) return;
		setStatus("connecting");

		const hasMicrophone = await requestMicrophonePermission();
		if (!hasMicrophone) {
			setError("microphone");
			// Refusing the mic while someone is ringing means the call cannot be
			// answered — hang it up so the caller is not left waiting.
			if (kind === "accept") await hangUpCall("declined");
			return;
		}

		// Claimed before the request: accepting tells this person's other
		// devices to stop ringing, and that notice reaches this one too.
		if (kind === "accept") markCallAnswered(chatId);

		let credentials: Awaited<ReturnType<typeof ChatApi.acceptCall>>;
		try {
			credentials =
				kind === "accept"
					? await ChatApi.acceptCall({ chatId })
					: await ChatApi.startCall({ chatId });
		} catch (requestError) {
			// 409 call_ended: answered just as the caller gave up.
			setError(requestError instanceof CallEndedError ? "ended" : "failed");
			return;
		}
		if (isLeavingRef.current) return;

		if (isWeb) {
			try {
				webEngineRef.current = await joinWebCall(credentials, {
					onJoined: () => setStatus("calling"),
					onRemoteJoined: () => setStatus("active"),
					onRemoteLeft: handleRemoteEnded,
					onError: (webError) => {
						console.warn("[call:web]", webError);
						setError("failed");
					},
				});
			} catch {
				// joinWebCall has already reported it; a refused microphone is
				// the usual cause, and the screen shows that as a failure.
				setError("failed");
			}
			return;
		}

		const engine = createAgoraRtcEngine();
		engineRef.current = engine;

		engine.initialize({
			appId: credentials.appId,
			channelProfile: ChannelProfileType.ChannelProfileCommunication,
		});

		const handler: IRtcEngineEventHandler = {
			onJoinChannelSuccess: () => {
				console.warn(
					`[call] joined ${credentials.channelName} as uid ${credentials.uid}`,
				);
				setStatus("calling");
			},
			// A voice call is 1:1 here, so the first remote user connects the call.
			onUserJoined: (_connection, remoteUid) => {
				console.warn(`[call] remote joined - uid: ${remoteUid}`);
				setStatus("active");
			},
			onUserOffline: (_connection, remoteUid, reason) => {
				console.warn(
					`[call] remote left - uid: ${remoteUid}, reason: ${reason}`,
				);
				handleRemoteEnded();
			},
			onError: (err, msg) => {
				console.warn(`[call] agora error ${err}: ${msg}`);
				setError("failed");
			},
		};
		handlerRef.current = handler;
		engine.registerEventHandler(handler);

		engine.enableAudio();
		engine.setEnableSpeakerphone(false);
		engine.joinChannel(
			credentials.token,
			credentials.channelName,
			credentials.uid,
			{
				channelProfile: ChannelProfileType.ChannelProfileCommunication,
				clientRoleType: ClientRoleType.ClientRoleBroadcaster,
				publishMicrophoneTrack: true,
				publishCameraTrack: false,
				autoSubscribeAudio: true,
				autoSubscribeVideo: false,
			},
		);
	}

	// Outgoing calls join as soon as the screen opens, and so do incoming ones
	// the user already answered in the system UI. Only an untouched incoming
	// call waits for the Accept button.
	//
	// Answering from the notification after the app was closed lands here while
	// the session is still being restored: the call APIs need a token, so wait
	// for auth to settle rather than firing without one.
	useEffect(() => {
		// On a cold start the route params can arrive a beat after the screen
		// does; acting on half-resolved params is how an answered call turns
		// into a new outgoing one.
		if (!chatId || isLoadingAuth) return;
		if (isIncoming && !isAnswered) return;
		if (!token) {
			setError("failed");
			return;
		}
		if (isIncoming) {
			connect("accept");
			return;
		}
		startOutgoingCall({ chatId, name: peerName });
		connect("start");
	}, [chatId, isIncoming, isAnswered, isLoadingAuth, token]);

	// Both signals are app-wide and keep their value after a call ends, so each
	// screen remembers what they were when it opened and only reacts to changes
	// from here on. Without this, the previous call's "ended" signal would close
	// every later call the moment it opened.
	const seenEndSignalRef = useRef(useCallStore.getState().endSignal);
	const seenMuteAtRef = useRef(useCallStore.getState().muteSignal?.at ?? 0);

	// The call ended elsewhere: the system call UI (lock screen, CallKit, Telecom
	// notification) or an end_call from the socket when the caller gave up.
	const endSignal = useCallStore((state) => state.endSignal);
	useEffect(() => {
		if (endSignal === seenEndSignalRef.current) return;
		seenEndSignalRef.current = endSignal;
		// A null endedChatId means "the call on screen"; anything else must match.
		const endedChatId = useCallStore.getState().endedChatId;
		if (endedChatId && endedChatId !== chatId) return;
		console.warn(
			`[call] ended elsewhere - chat: ${endedChatId ?? "the active call"}`,
		);
		// Held for a moment rather than closed on the spot: a screen that
		// vanishes leaves the other person guessing whether the call was
		// refused, missed, or simply broke.
		finishWithNotice(useCallStore.getState().endedReason ?? "remoteEnded");
	}, [endSignal, chatId]);

	// The system call UI toggled mute.
	const muteSignal = useCallStore((state) => state.muteSignal);
	useEffect(() => {
		if (!muteSignal || muteSignal.at === seenMuteAtRef.current) return;
		seenMuteAtRef.current = muteSignal.at;
		setIsMuted(muteSignal.muted);
		engineRef.current?.muteLocalAudioStream(muteSignal.muted);
		webEngineRef.current?.mute(muteSignal.muted);
	}, [muteSignal]);

	// Let the OS drop its "connecting" state once media is actually flowing.
	useEffect(() => {
		if (status !== "active") return;
		reportConnected();
	}, [status]);

	// Backstop for an unanswered call. The server gives up at 45s and sends a
	// "missed" hangup; this only fires if that never arrives — a dropped socket
	// with no push getting through.
	useEffect(() => {
		if (status !== "calling") return;
		const timeout = setTimeout(() => {
			releaseEngine();
			hangUpCall();
			leaveScreen();
		}, RING_TIMEOUT_MS);
		return () => clearTimeout(timeout);
	}, [status]);

	// Always hand the microphone back — and stop ringing — however the screen is left.
	useEffect(() => {
		return () => {
			isLeavingRef.current = true;
			if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
			clearCallAnswered(chatId);
			releaseEngine();
			useCallStore.getState().clearIncomingCall();
			// Leaving this set would make the next call believe the OS still
			// owns a session for it.
			useCallStore.getState().setSystemCall(null);
		};
	}, []);

	// The timer only runs while both sides are connected.
	useEffect(() => {
		if (status !== "active") return;
		const interval = setInterval(() => setDuration((prev) => prev + 1), 1000);
		return () => clearInterval(interval);
	}, [status]);

	/** Answer an incoming call. */
	function handleAccept() {
		connect("accept");
	}

	/** The other side left the channel — no need to tell the server. */
	function handleRemoteEnded() {
		reportRemoteEnded();
		finishWithNotice("remoteEnded");
	}

	/** Reject an incoming call, or hang up one already in progress. */
	function handleEnd() {
		releaseEngine();
		// A call that was never answered here is a decline, which the server
		// turns into a missed-call entry on the other devices.
		hangUpCall(status === "incoming" ? "declined" : "ended");
		leaveScreen();
	}

	function toggleMute() {
		const next = !isMuted;
		setIsMuted(next);
		engineRef.current?.muteLocalAudioStream(next);
		webEngineRef.current?.mute(next);
	}

	function toggleSpeaker() {
		const next = !isSpeakerOn;
		setIsSpeakerOn(next);
		engineRef.current?.setEnableSpeakerphone(next);
	}

	return {
		chatId,
		chatRoom,
		peerName,
		peerImage,
		status,
		endedReason,
		duration,
		error,
		isMuted,
		isSpeakerOn,
		handleAccept,
		handleEnd,
		toggleMute,
		toggleSpeaker,
	};
}
