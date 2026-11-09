import type { Language } from "@/i18n";

export default class NumberService {
	public static formatNumberToVND = (number: string | number) => {
		const comma = NumberService.addCommaToNumber(number);
		if (!comma) return comma;
		return `${comma}đ`;
	};
	public static formatToCurrency = ({
		locale = "vi",
		number,
	}: {
		number: string | number;
		locale?: Language;
	}) => {
		const comma = NumberService.addCommaToNumber(number);
		if (!comma) return comma;
		if (locale === "vi") return `${comma}đ`;
		if (locale === "en") return `$${comma}`;
		return comma;
	};
	public static addCommaToNumber = (number: string | number | null) => {
		if (!number) return "";
		const n = Number(number);
		if (isNaN(n)) return ""; // Return an empty string if the input is not a valid number

		return n.toLocaleString("en-US"); // F
	};
}
