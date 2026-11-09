import { getCalendars, getLocales } from "expo-localization";
import { create } from "zustand";
import i18n from "@/i18n";

/**
 * `Accept-Language` is the standard header for this, so the server can read it
 * without any custom handling. There is no standard for a timezone, and
 * `x-timezone` is the usual convention.
 */
export const LOCALE_HEADER = "x-locale";
export const TIMEZONE_HEADER = "x-timezone";

type LocaleStore = {
	/** IETF BCP 47 tag with region, e.g. "vi-VN". */
	locale: string | null;
	/** IANA zone, e.g. "Asia/Ho_Chi_Minh". */
	timeZone: string | null;
	/** Re-reads the device settings — they can change while the app is open. */
	refresh: () => void;
};

/**
 * Both expo-localization calls are synchronous, so the store holds real values
 * from the moment it is first read: no window exists in which a request could
 * go out without them.
 *
 * It still fails soft. A device that cannot answer should send no header rather
 * than take the whole module down with it, and this runs in the headless push
 * task too, where the native module may not be available.
 */
function readDevice(): Pick<LocaleStore, "locale" | "timeZone"> {
	try {
		return {
			locale: getLocales()[0]?.languageTag ?? null,
			timeZone:
				getCalendars()[0]?.timeZone ??
				Intl.DateTimeFormat().resolvedOptions().timeZone ??
				null,
		};
	} catch {
		return { locale: null, timeZone: null };
	}
}

export const useLocaleStore = create<LocaleStore>((set) => ({
	...readDevice(),
	refresh: () => set(readDevice()),
}));

/**
 * The language the app is actually showing.
 *
 * This is what a translated server message has to match: the in-app language
 * picker is the user's explicit choice and it overrides the device, so a phone
 * set to English can be running the app in Vietnamese. Empty until i18n
 * finishes initialising, which is what the device tag is for.
 */
function appLanguage(): string | null {
	try {
		return i18n.language || null;
	} catch {
		return null;
	}
}

/**
 * The base language of a BCP 47 tag: "vi-VN" → "vi".
 *
 * The server matches `x-locale` against its bare catalogue keys, so a tag with
 * a region matches nothing and it falls back to `accept-language` — which the
 * platform fills in from the device, not from the app.
 */
function baseLanguage(tag: string | null): string | null {
	return tag?.split("-")[0]?.toLowerCase() || null;
}

/** Locale headers for an outgoing request; absent values are simply not sent. */
export function localeHeaders(): Record<string, string> {
	const { locale, timeZone } = useLocaleStore.getState();
	const language = baseLanguage(appLanguage() ?? locale);
	return {
		...(language ? { [LOCALE_HEADER]: language } : {}),
		...(timeZone ? { [TIMEZONE_HEADER]: timeZone } : {}),
	};
}
