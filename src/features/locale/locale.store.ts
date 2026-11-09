import i18n from "i18next";

/**
 * The language the app is showing, sent as `Accept-Language` so the backend can
 * answer `detail` messages in it. The user's saved choice lives on the profile
 * (`preferredLanguage` on GET /api/v1/me); see features/locale/use-language-sync.
 */
export function localeHeaders(): Record<string, string> {
	let language: string | null = null;
	try {
		language = i18n.language?.split("-")[0] || null;
	} catch {
		language = null;
	}
	return language ? { "Accept-Language": language } : {};
}
