import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import vi from "./locales/vi.json";

/**
 * Vietnamese only: neither the API doc nor the project spec asks for more than
 * one language. i18next stays as the single place the strings live, so a second
 * language later is one more JSON file.
 */
void i18n.use(initReactI18next).init({
	resources: { vi: { translation: vi } },
	lng: "vi",
	fallbackLng: "vi",
	interpolation: { escapeValue: false },
	react: { useSuspense: false },
	showSupportNotice: false,
});

export default i18n;
