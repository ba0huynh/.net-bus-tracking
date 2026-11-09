import env from "@/../env";
import api from "@/utils/api";

export default class NotificationServices {
	public static async postToken({
		notificationToken,
		token,
		type,
		notificationSound,
	}: {
		notificationToken: string;
		token: string;
		type: "expo" | "android" | "ios" | "web";
		/**
		 * The sound this device chose, for the server to put on its pushes. Left out
		 * keeps what the server has. Only meaningful for the `expo` token, which is
		 * the one pushes are sent to.
		 */
		notificationSound?: string | null;
	}) {
		const res = await api.fetch(`${env.API_URL}/notification-tokens`, {
			method: "POST",
			body: { token: notificationToken, type, notificationSound },
			token,
		});
		// A refusal is a failure too: the caller records the token as sent only
		// when this resolves, and one never stored here gets no pushes at all.
		if (!res.ok)
			throw new Error(`notification token not saved (${res.status})`);
	}
	/**
	 * VoIP push token — a different token from the regular push one, and the only
	 * way the backend can ring this device while the app is killed.
	 * `type` is "APNS_VOIP" on iOS and "FCM" on Android.
	 */
	public static async postVoipToken({
		token,
		voipToken,
		type,
	}: {
		token: string;
		voipToken: string;
		type: "APNS_VOIP" | "FCM";
	}) {
		await api.fetch(`${env.API_URL}/notification-tokens`, {
			method: "POST",
			body: { token: voipToken, type },
			token,
		});
	}
	public static async deleteToken({
		token,
		expoPushToken,
	}: {
		token: string;
		expoPushToken: string;
	}) {
		await api.fetch(`${env.API_URL}/notification-tokens`, {
			method: "DELETE",
			body: { token: expoPushToken },
			token,
		});
	}
}
