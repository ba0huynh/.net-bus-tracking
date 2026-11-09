/**
 * Push in the browser — the native build has none of it: phones use the Expo
 * push token. The real thing is in `web-push.web.ts`, which Metro picks for the
 * web build; this stand-in keeps the same shape so shared code can import
 * either without checking the platform.
 */
export type WebPushStatus = "unsupported" | "denied" | "off" | "on";

export async function getWebPushStatus(): Promise<WebPushStatus> {
	return "unsupported";
}

export async function registerWebPush(_options: {
	prompt: boolean;
}): Promise<string | null> {
	return null;
}

export function onWebPushForeground(_listener: () => void): () => void {
	return () => {};
}
