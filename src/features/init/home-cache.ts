import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * The home screen's data from the last successful start, so the next launch
 * can draw it at once and refresh behind it — start-up then no longer waits on
 * the network to show something real.
 *
 * Only ever a head start: init still runs and replaces it. A copy is used only
 * for the same session (a hash of the token, so the token itself is not stored
 * twice), the same view and the same search filter or organization, and only
 * while it is under a week old.
 */
const KEY = "home-cache:v1";
const MAX_AGE_MS = 7 * 24 * 3600_000;

type Mode = "worker" | "employer";
type Entry = {
	mode: Mode;
	session: string;
	scope: string;
	savedAt: number;
	data: unknown;
};

/** A short, stable tag for the session — enough to tell sessions apart. */
function sessionTag(token: string | null | undefined) {
	if (!token) return "guest";
	let h = 5381;
	for (let i = 0; i < token.length; i++)
		h = ((h << 5) + h + token.charCodeAt(i)) | 0;
	return (h >>> 0).toString(36);
}

async function readAll(): Promise<Partial<Record<Mode, Entry>>> {
	try {
		const raw = await AsyncStorage.getItem(KEY);
		return raw ? JSON.parse(raw) : {};
	} catch {
		return {};
	}
}

/** The saved data for this view, session and scope, or null. Never throws. */
export async function loadHomeCache(
	mode: Mode,
	token: string | null | undefined,
	scope: string,
) {
	const entry = (await readAll())[mode];
	if (!entry) return null;
	if (entry.session !== sessionTag(token) || entry.scope !== scope) return null;
	if (Date.now() - entry.savedAt > MAX_AGE_MS) return null;
	return entry.data;
}

/** Saves what the home screen was just drawn from. Fire-and-forget; never throws. */
export function saveHomeCache(
	mode: Mode,
	token: string | null | undefined,
	scope: string,
	data: unknown,
) {
	void (async () => {
		try {
			const all = await readAll();
			all[mode] = {
				mode,
				session: sessionTag(token),
				scope,
				savedAt: Date.now(),
				data,
			};
			await AsyncStorage.setItem(KEY, JSON.stringify(all));
		} catch {}
	})();
}

/** On sign-out: an employer's job list should not outlive the session. */
export function clearHomeCache() {
	AsyncStorage.removeItem(KEY).catch(() => {});
}
