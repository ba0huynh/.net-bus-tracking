import type {
	IAgoraRTCClient,
	IAgoraRTCRemoteUser,
	IMicrophoneAudioTrack,
} from "agora-rtc-sdk-ng";

/**
 * Agora for the browser.
 *
 * `react-native-agora` is native only: on web its engine never initialises, so
 * an answered call sat on "Connecting…" for good. The credentials are the same
 * ones the native path uses — app id, channel, token and uid all come from the
 * server — only the SDK differs.
 *
 * Imported lazily so the ~1MB SDK is only fetched when a call actually starts,
 * and so the native bundles never pull it in at all.
 */
export type WebCallHandlers = {
	/** We are in the channel; the other side may not be yet. */
	onJoined: () => void;
	/** Someone else is in the channel and audible — the call is up. */
	onRemoteJoined: () => void;
	/** The other side left. */
	onRemoteLeft: () => void;
	onError: (error: unknown) => void;
};

export type WebCallEngine = {
	mute: (muted: boolean) => void;
	leave: () => Promise<void>;
};

export async function joinWebCall(
	credentials: {
		appId: string;
		channelName: string;
		token: string;
		uid: number;
	},
	handlers: WebCallHandlers,
): Promise<WebCallEngine> {
	const { default: AgoraRTC } = await import("agora-rtc-sdk-ng");

	const client: IAgoraRTCClient = AgoraRTC.createClient({
		mode: "rtc",
		// Voice only, so the codec never matters — vp8 is the safe default.
		codec: "vp8",
	});

	let microphone: IMicrophoneAudioTrack | null = null;
	let hasLeft = false;

	const subscribe = async (
		user: IAgoraRTCRemoteUser,
		mediaType: "audio" | "video",
	) => {
		if (mediaType !== "audio") return;
		try {
			await client.subscribe(user, mediaType);
			user.audioTrack?.play();
			handlers.onRemoteJoined();
		} catch (error) {
			handlers.onError(error);
		}
	};

	client.on("user-published", subscribe);
	client.on("user-left", () => {
		if (!hasLeft) handlers.onRemoteLeft();
	});
	client.on("exception", (event) => console.warn("[call:web]", event));

	try {
		await client.join(
			credentials.appId,
			credentials.channelName,
			credentials.token,
			credentials.uid,
		);
		handlers.onJoined();

		// After joining, so a refused microphone still leaves a channel to hang up
		// from rather than a half-open call.
		microphone = await AgoraRTC.createMicrophoneAudioTrack();
		await client.publish([microphone]);

		// Someone already in the channel when we arrived: `user-published` only
		// fires for what happens next, so they have to be picked up by hand.
		for (const user of client.remoteUsers) {
			if (user.hasAudio) await subscribe(user, "audio");
		}
	} catch (error) {
		handlers.onError(error);
		throw error;
	}

	return {
		mute: (muted) => {
			// setEnabled would release the device; setMuted keeps it and is instant.
			microphone?.setMuted(muted).catch(() => {});
		},
		leave: async () => {
			hasLeft = true;
			client.removeAllListeners();
			microphone?.stop();
			microphone?.close();
			microphone = null;
			await client.leave().catch(() => {});
		},
	};
}
