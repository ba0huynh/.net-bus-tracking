import { useTranslation } from "react-i18next";

export default function useCategory() {
	const { t } = useTranslation();

	const getCategoryName = (name: string) => {
		const key = `screens.categories.${name.toLowerCase()}`;
		const translated = t(key);
		return translated === key ? name : translated;
	};
	return { getCategoryName };
}
