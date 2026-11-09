import { Platform } from "react-native";

/**
 * VietQR's bank-app deeplink directory.
 *
 * The list is per-platform because the schemes differ, and it is keyed by the
 * bank's BIN — the same `bin` our own bank accounts carry, so no mapping table
 * is needed. See https://www.vietqr.io/en/danh-sach-api/deeplink-app-ngan-hang
 */
const DEEPLINK_URL = {
	android: "https://api.vietqr.io/v2/android-app-deeplinks",
	ios: "https://api.vietqr.io/v2/ios-app-deeplinks",
} as const;

export type BankApp = {
	/** The bank's BIN, e.g. "970418". */
	appId: string;
	appName: string;
	appLogo: string | null;
	bankName: string;
	/** The link that opens the bank's app. */
	deeplink: string;
};

/**
 * Cached for the session: the directory is a static list that changes when a
 * bank ships a new app, not per request.
 */
let cache: Promise<BankApp[]> | null = null;

function parseApps(payload: unknown): BankApp[] {
	const apps = (payload as { data?: { apps?: unknown } })?.data?.apps;
	if (!Array.isArray(apps)) return [];
	// Hand-checked rather than schema-parsed: this is a third-party list, and one
	// malformed row should cost us that row, not the whole directory.
	return apps.flatMap((app) => {
		const { appId, appName, appLogo, bankName, deeplink } = (app ??
			{}) as Record<string, unknown>;
		if (typeof appId !== "string" || typeof deeplink !== "string") return [];
		return [
			{
				appId,
				appName: typeof appName === "string" ? appName : "",
				appLogo: typeof appLogo === "string" ? appLogo : null,
				bankName: typeof bankName === "string" ? bankName : "",
				deeplink,
			},
		];
	});
}

async function fetchApps(): Promise<BankApp[]> {
	const url = Platform.OS === "ios" ? DEEPLINK_URL.ios : DEEPLINK_URL.android;
	try {
		const res = await fetch(url);
		if (!res.ok) return [];
		return parseApps(await res.json());
	} catch {
		// Offline, or VietQR is down. The QR image is still the way to pay, so a
		// missing deeplink is a degraded button rather than a broken screen.
		return [];
	}
}

function getApps() {
	// Kept even when empty so a dead directory is not re-fetched on every tap;
	// `reset` is there for a manual retry.
	cache ??= fetchApps();
	return cache;
}

/** The deeplink for a bank, by BIN. Null when the directory does not list it. */
async function getBankAppDeepLink(bin: string) {
	const apps = await getApps();
	return apps.find((app) => app.appId === bin)?.deeplink ?? null;
}

function reset() {
	cache = null;
}

const VietQrService = { getBankAppDeepLink, getApps, reset } as const;
export default VietQrService;
