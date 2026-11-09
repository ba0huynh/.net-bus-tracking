import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Localization from "expo-localization";
import i18n, { changeLanguage } from "i18next";
import { initReactI18next } from "react-i18next";
import { I18nManager } from "react-native";
import enAuth from "./locales/en/auth.json";
import enCommon from "./locales/en/common.json";
import enComp from "./locales/en/comp.json";
import enView from "./locales/en/view.json";
import translationEn from "./locales/en.json";
import viAuth from "./locales/vi/auth.json";
import viCommon from "./locales/vi/common.json";
import viComp from "./locales/vi/comp.json";
import viView from "./locales/vi/view.json";
import translationVi from "./locales/vi.json";

const resources = {
	en: {
		translation: translationEn,
		common: enCommon,
		auth: enAuth,
		view: enView,
		comp: enComp,
	},
	vi: {
		translation: translationVi,
		common: viCommon,
		auth: viAuth,
		view: viView,
		comp: viComp,
	},
};

const RTL_LANGUAGES = ["ar", "ar-SA"];

const LANGUAGE_KEY = "@app_language";

const initI18n = async () => {
	try {
		// Try to get saved language preference
		const savedLanguage = await AsyncStorage.getItem(LANGUAGE_KEY);

		// Determine which language to use
		let selectedLanguage = savedLanguage;
		if (!selectedLanguage) {
			// If no saved language, use device locale or fallback
			const deviceLocales = Localization.getLocales();
			const deviceLocale = deviceLocales[0]?.languageTag || "en";
			const languageCode = deviceLocale.split("-")[0];

			// Try exact locale match first
			if (deviceLocale in resources) {
				selectedLanguage = deviceLocale;
			}

			// Then try language code match
			else if (languageCode in resources) {
				selectedLanguage = languageCode;
			} else {
				selectedLanguage = "en";
			}
		}

		// Handle RTL layout
		const isRTL = RTL_LANGUAGES.includes(selectedLanguage);

		if (I18nManager.isRTL !== isRTL) {
			I18nManager.allowRTL(isRTL);
			I18nManager.forceRTL(isRTL);
		}

		// eslint-disable-next-line import/no-named-as-default-member
		await i18n.use(initReactI18next).init({
			resources,
			// i18next prints a console promo for Locize, its paid hosted product,
			// once per launch. Nothing is wrong when it appears — it just buries the
			// logs that matter.
			showSupportNotice: false,
			lng: selectedLanguage,
			ns: ["translation", "common", "view", "comp"],
			defaultNS: "translation",
			fallbackLng: {
				"en-*": ["en"],
				"vi-*": ["vi"],
				default: ["en"],
			},
			interpolation: {
				escapeValue: false,
			},
			react: {
				useSuspense: false,
			},
		});

		// Save the selected language
		if (!savedLanguage) {
			await AsyncStorage.setItem(LANGUAGE_KEY, selectedLanguage);
		}
	} catch (error) {
		console.error("Error initializing i18n:", error);

		// Initialize with defaults if there's an error
		// eslint-disable-next-line import/no-named-as-default-member
		await i18n.use(initReactI18next).init({
			resources,
			// Also here: this is the fallback init when the one above threw, and it
			// would otherwise print the notice on exactly the launches that already
			// went wrong.
			showSupportNotice: false,
			lng: "en",
			fallbackLng: "en",
			interpolation: {
				escapeValue: false,
			},
			react: {
				useSuspense: false,
			},
		});
	}
};

initI18n();

export default i18n;
export async function saveLanguage(item: Language) {
	changeLanguage(item);
	await AsyncStorage.setItem(LANGUAGE_KEY, item);
}
export const SupportedLanguages = Object.keys(resources);
export type Language = keyof typeof resources;
