import { useTranslation } from "react-i18next";

/**
 * Review-screen inputs are filled in by the AI, so a grey placeholder looks
 * like real data. Prefixing it with "Vd." / "Ex." says it is only an example.
 */
export default function useExamplePlaceholder() {
	const { i18n } = useTranslation();
	const prefix = i18n.language === "en" ? "Ex." : "Vd.";
	return (placeholder: string) => `${prefix} ${placeholder}`;
}
