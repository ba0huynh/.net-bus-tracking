import { create } from "zustand";

/**
 * How a call ended, as the app talks about it — the other side hung up,
 * refused, or never picked up.
 */
export type CallEndReason = "remoteEnded" | "declined" | "unanswered";

export type IncomingCall = {
	chatId: string;
	/** The "calling" message that announced it — used to ignore repeats. */
	messageId: string;
	callerId: string;
	callerName: string;
	callerImage: string | null;
};

/** A call the OS knows about, through CallKit (iOS) or Core-Telecom (Android). */
export type SystemCall = {
	/** OS-assigned id, used for answerCall / endCall / reportCallEnded. */
	callId: string;
	/** Set when the OS answered an incoming call and is waiting for media. */
	requestId?: string;
	chatId?: string;
};

type CallStore = {
	incomingCall: IncomingCall | null;
	setIncomingCall: (call: IncomingCall) => void;
	clearIncomingCall: () => void;

	systemCall: SystemCall | null;
	setSystemCall: (call: SystemCall | null) => void;

	/** Bumped when the call is over, so the call screen can leave the channel. */
	endSignal: number;
	/** Which chat the end was for — null means "whatever call is on screen". */
	endedChatId: string | null;
	/**
	 * Why it ended, so the screen can say so before it closes. Null when
	 * nothing said — the screen then falls back to a plain "call ended".
	 */
	endedReason: CallEndReason | null;
	requestEnd: (chatId?: string, reason?: CallEndReason) => void;

	/** Last mute press on the system call UI, applied to the Agora stream. */
	muteSignal: { muted: boolean; at: number } | null;
	requestMute: (muted: boolean, at: number) => void;
};

export const useCallStore = create<CallStore>((set) => ({
	incomingCall: null,
	setIncomingCall: (incomingCall) => set({ incomingCall }),
	clearIncomingCall: () => set({ incomingCall: null }),

	systemCall: null,
	setSystemCall: (systemCall) => set({ systemCall }),

	endSignal: 0,
	endedChatId: null,
	endedReason: null,
	requestEnd: (chatId, reason) =>
		set((state) => ({
			endSignal: state.endSignal + 1,
			endedChatId: chatId ?? null,
			endedReason: reason ?? null,
		})),

	muteSignal: null,
	requestMute: (muted, at) => set({ muteSignal: { muted, at } }),
}));
