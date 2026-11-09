/**
 * The privacy policy in the app's current language.
 *
 * The website serves each language at its own URL — `/chinh-sach-bao-mat`
 * is Vietnamese, `/privacy-policy` is English — so the link has to follow
 * the language rather than always opening one of them.
 */
export function privacyPolicyUrl(language: string | undefined) {
	return language?.startsWith("vi")
		? "https://jobfling.com/chinh-sach-bao-mat"
		: "https://jobfling.com/privacy-policy";
}

/**
 * The terms of service on the website.
 *
 * The website serves terms of service at `/dieu-khoan`.
 */
export function termsOfServiceUrl() {
	return "https://jobfling.com/dieu-khoan";
}
