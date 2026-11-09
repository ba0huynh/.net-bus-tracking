import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Localization from "expo-localization";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import vi from "./locales/vi.json";

/**
 * Vietnamese and English. The API has a per-user `preferredLanguage`
 * (GET/PATCH /api/v1/me); the app applies it after sign-in and writes it back
 * when the user changes language. Requests carry `Accept-Language`.
 *
 * Vietnamese is the default; English is used when the device is set to it.
 */
export const resources = {
	vi: { translation: vi },
	en: { translation: en },
} as const;

export type Language = keyof typeof resources;
export const SupportedLanguages = Object.keys(resources) as Language[];
const LANGUAGE_KEY = "app-language";

function deviceLanguage(): Language {
	try {
		const code = Localization.getLocales()[0]?.languageCode;
		return code === "en" ? "en" : "vi";
	} catch {
		return "vi";
	}
}

void i18n.use(initReactI18next).init({
	resources,
	lng: deviceLanguage(),
	fallbackLng: "vi",
	interpolation: { escapeValue: false },
	react: { useSuspense: false },
	showSupportNotice: false,
});

// A choice made in the app wins over the device setting.
AsyncStorage.getItem(LANGUAGE_KEY)
	.then((saved) => {
		if (saved && saved in resources && saved !== i18n.language) {
			void i18n.changeLanguage(saved);
		}
	})
	.catch(() => {});

export async function saveLanguage(language: Language) {
	await i18n.changeLanguage(language);
	await AsyncStorage.setItem(LANGUAGE_KEY, language).catch(() => {});
}

export default i18n;
