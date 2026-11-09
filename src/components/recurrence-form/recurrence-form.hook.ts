import { useMemo } from "react";
import { useForm, useSelector } from "@tanstack/react-form";
import type { RecurrenceRule } from "@/common/types/recurence.type";
import { getDayWeekFromNumber } from "./recurrence.helper";
import type { RecurrenceFormProps } from "./recurrence-form.type";

export default function useRecurrenceForm({
	date,
	onSave,
	initialValue: init,
	defaultRecurrence,
	onBack,
}: RecurrenceFormProps) {
	const initialValue: RecurrenceRule = useMemo(() => {
		const source = init ?? defaultRecurrence;
		if (source) {
			return structuredClone(source);
		}
		return {
			byDay: [getDayWeekFromNumber(date.getDay())],
			end: {
				type: "count",
				count: 10,
				until: new Date(new Date(date).setDate(date.getDate() + 10)),
			},
			frequency: "weekly",
			interval: 1,
			weekAnchor: getDayWeekFromNumber(date.getDay()),
		};
	}, [init, defaultRecurrence, date]);

	const form = useForm({
		defaultValues: initialValue,
		onSubmit: async ({ value }) => {
			onSave(value);
		},
	});

	const formValues = useSelector(form.store, (s) => s.values);

	function handleChange<K extends keyof RecurrenceRule>(
		key: K,
		value: RecurrenceRule[K],
	) {
		(form.setFieldValue as any)(key, value);
	}

	function handleChangeEnd<K extends keyof RecurrenceRule["end"]>(
		key: K,
		value: RecurrenceRule["end"][K],
	) {
		(form.setFieldValue as any)(`end.${key}`, value);
	}

	function handleSubmit() {
		form.handleSubmit();
	}

	const handleBack = () => {
		onBack();
	};

	return {
		form: formValues,
		formInstance: form,
		handleChange,
		handleSubmit,
		handleChangeEnd,
		handleBack,
	};
}
