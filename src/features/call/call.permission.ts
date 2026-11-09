import {
	getRecordingPermissionsAsync,
	requestRecordingPermissionsAsync,
} from "expo-audio";

/**
 * Agora needs the microphone before joining a channel. Asks only when the user
 * has not decided yet, so a previous denial does not re-prompt on every call.
 *
 * Returns true when the permission cannot be determined — the native module is
 * missing until the app is rebuilt, and a check that cannot run must not be the
 * thing that stops a call: the platform still prompts when audio starts.
 */
export default async function requestMicrophonePermission() {
	try {
		const current = await getRecordingPermissionsAsync();
		if (current.granted) return true;
		if (!current.canAskAgain) return false;
		const requested = await requestRecordingPermissionsAsync();
		return requested.granted;
	} catch (error) {
		console.warn("[call] microphone permission check unavailable", error);
		return true;
	}
}
