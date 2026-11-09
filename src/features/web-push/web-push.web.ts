import { getApps, initializeApp } from "firebase/app";
import {
	getMessaging,
	getToken,
	isSupported,
	onMessage,
} from "firebase/messaging";
import type { WebPushStatus } from "./web-push";

export type { WebPushStatus };

/**
 * Push in the browser, through Firebase Cloud Messaging: the page gets an FCM
 * registration token, the server sends to it, and the service worker
 * (`public/firebase-messaging-sw.js`) shows the notification with the tab closed.
 *
 * Needs the Firebase web app's settings in the build (`EXPO_PUBLIC_FIREBASE_*`,
 * see `.env.example`). Without them it reports "unsupported" and the rest of the
 * app carries on without it.
 */

// Each read spelled out: Expo inlines `process.env.EXPO_PUBLIC_*` only when the
// name is written in full.
const config = {
	apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
	projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
	messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
	appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};
const VAPID_KEY = process.env.EXPO_PUBLIC_FIREBASE_VAPID_KEY;
const SERVICE_WORKER = "/firebase-messaging-sw.js";

const isConfigured = () =>
	Boolean(
		config.apiKey &&
			config.projectId &&
			config.messagingSenderId &&
			config.appId &&
			VAPID_KEY,
	);

/** The browser can do push at all (not an old one, not a private window that blocks it). */
async function browserCanPush() {
	return (
		typeof window !== "undefined" &&
		"Notification" in window &&
		"serviceWorker" in navigator &&
		"PushManager" in window &&
		(await isSupported().catch(() => false))
	);
}

function messaging() {
	const app = getApps()[0] ?? initializeApp(config);
	return getMessaging(app);
}

/**
 * Where push stands in this browser: `unsupported` (no configuration, or a
 * browser that cannot), `denied` (blocked — only the browser's own settings can
 * undo it), `off` (not asked yet), or `on`.
 */
export async function getWebPushStatus(): Promise<WebPushStatus> {
	if (!isConfigured() || !(await browserCanPush())) return "unsupported";
	if (Notification.permission === "granted") return "on";
	if (Notification.permission === "denied") return "denied";
	return "off";
}

/**
 * The FCM token for this browser, or null.
 *
 * With `prompt` off it only registers when permission was already given, so
 * opening the app never throws a permission box at someone who has not asked
 * for it (browsers also punish that by hiding later requests). Turned on by the
 * person's own tap, it asks.
 */
export async function registerWebPush({
	prompt,
}: {
	prompt: boolean;
}): Promise<string | null> {
	try {
		if (!isConfigured() || !(await browserCanPush())) return null;
		if (Notification.permission === "denied") return null;
		if (Notification.permission !== "granted") {
			if (!prompt) return null;
			if ((await Notification.requestPermission()) !== "granted") return null;
		}
		const registration = await navigator.serviceWorker.register(SERVICE_WORKER);
		await navigator.serviceWorker.ready;
		return (
			(await getToken(messaging(), {
				vapidKey: VAPID_KEY,
				serviceWorkerRegistration: registration,
			})) || null
		);
	} catch (error) {
		console.warn("Web push registration failed", error);
		return null;
	}
}

/**
 * A push that arrives while the page is open and focused. The browser shows
 * nothing for these, so the app is told and can refresh what it lists.
 */
export function onWebPushForeground(listener: () => void) {
	let unsubscribe = () => {};
	void (async () => {
		if (!isConfigured() || !(await browserCanPush())) return;
		unsubscribe = onMessage(messaging(), () => listener());
	})();
	return () => unsubscribe();
}
