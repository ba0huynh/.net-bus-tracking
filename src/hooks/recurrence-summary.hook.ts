import {
	FrequencyTypes,
	type RecurrenceRule,
} from "@/common/types/recurence.type";
import useTranslate from "@/hooks/translate.hook";

/** The parts of a rule a summary reads; `until` may still be a string off the wire. */
export type RecurrenceSummaryRule = Pick<
	RecurrenceRule,
	"frequency" | "interval" | "byDay"
> & {
	end: { type: RecurrenceRule["end"]["type"]; count: number; until: Date | string };
};

/**
 * "Mỗi 1 tuần vào Thứ 6, Thứ 7, Chủ nhật" — one line saying how a series
 * repeats. Shared by the shift form's recurrence picker and the AI assistant's
 * draft, so a rule reads the same wherever it is shown.
 */
export default function useRecurrenceSummary() {
	const { currentLanguage, t } = useTranslate("comp:recurrenceSelectSection.");
	const { t: tF } = useTranslate("comp:recurrenceForm.");

	return (rule: RecurrenceSummaryRule) => {
		const { frequency, interval, byDay, end } = rule;
		let summary = "";

		const freqLabel = tF(`frequency.${frequency}`).toLowerCase();
		summary += t("summary.every", {
			interval: interval > 1 ? `${interval} ` : `${t("summary.everySingle")} `,
			frequency: freqLabel,
			suffix: interval > 1 && currentLanguage === "en" ? "s" : "",
		});

		if (frequency === FrequencyTypes.Weekly && byDay.length > 0) {
			const dayLabels = byDay.map((day) => tF(`dayWeek.${day}`)).join(", ");
			summary += ` ${t("summary.byDay", { dayWeek: dayLabels })}`;
		}

		if (end.type === "count") {
			summary += `, ${t("summary.end.count", { count: end.count })}`;
		} else if (end.type === "until") {
			const dateStr = new Date(end.until).toLocaleDateString();
			summary += `, ${t("summary.end.until", { until: dateStr })}`;
		}

		// An empty single-interval word (English) leaves a double space behind.
		return summary.replace(/\s{2,}/g, " ").trim();
	};
}
