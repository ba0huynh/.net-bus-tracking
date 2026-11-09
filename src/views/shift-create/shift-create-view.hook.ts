import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { useForm, useSelector } from "@tanstack/react-form";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { refreshEmployerJobs } from "@/features/job/employer-jobs.keys";
import { useEmployerJobDetail } from "@/features/job/job-detail-employer.query";
import { useJobSearchStore } from "@/features/job-search/search-job.store";
import ShiftApi from "@/features/shift/api/shift.api";
import { refreshJobShifts } from "@/features/shift-list-employer/job-shifts.query";
import {
	canBeUrgent,
	formShiftRange,
	useUrgentWindowHours,
} from "@/features/shift/urgent";
import useTranslate from "@/hooks/translate.hook";
import NumberService from "@/services/Number";
import type { ShiftForm } from "./shift-create-view.type";

function hourOffset(hour: number) {
	return 1000 * 60 * 60 * hour;
}

/** Minutes as a Postgres interval: 90 becomes "01:30:00". */
function toInterval(minutes: number) {
	const hours = Math.floor(minutes / 60);
	const rest = Math.floor(minutes % 60);
	return `${String(hours).padStart(2, "0")}:${String(rest).padStart(2, "0")}:00`;
}

/**
 * How long the shift runs, in minutes. An end at or before the start belongs to
 * the next day — the same rule the server applies when it stores the shift.
 */
function shiftMinutes(startTime: Date, endTime: Date) {
	const start = startTime.getHours() * 60 + startTime.getMinutes();
	const end = endTime.getHours() * 60 + endTime.getMinutes();
	return end > start ? end - start : end + 24 * 60 - start;
}

function createInitialShift(baseDate: Date = new Date()): ShiftForm["shifts"][0] {
	return {
		startTime: new Date(new Date(baseDate.getTime() + hourOffset(2)).setMinutes(0)),
		endTime: new Date(new Date(baseDate.getTime() + hourOffset(6)).setMinutes(0)),
		// Matches the job form's own default, so a new shift behaves the way
		// the employer already expects until they say otherwise.
		approvalRequired: true,
		jobPlaceId: undefined,
		jobPlaceIds: undefined,
	};
}

export default function useShiftCreateView() {
	const { token, showAuthModal } = useAuth();
	const { t } = useTranslate("view:shiftCreate.");
	const { id: jobId } = useLocalSearchParams<{ id: string }>();
	const { data: jobDetail } = useEmployerJobDetail(jobId);
	const jobPlaces =
		(jobDetail?.places as unknown as {
			id: string;
			placeId?: string;
			name?: string | null;
			address?: string;
		}[]) ?? [];

	const initialValue = useMemo<ShiftForm>(() => {
		const now = new Date();
		return {
			date: now,
			jobPlaceId: null,
			jobPlaceIds: [],
			shifts: [createInitialShift(now)],
		};
	}, []);
	const urgentWindowHours = useUrgentWindowHours();

	/** Whether this shift of the form may be marked urgent — see `canBeUrgent`. */
	function canShiftBeUrgent(formValues: ShiftForm, shift: ShiftForm["shifts"][0]) {
		const effectiveRecurrence =
			shift.recurrenceRule === null
				? undefined
				: (shift.recurrenceRule || formValues.recurrenceRule);
		return canBeUrgent({
			...formShiftRange(formValues.date, shift.startTime, shift.endTime),
			recurring: !!effectiveRecurrence,
			windowHours: urgentWindowHours,
		});
	}

	const [showSuccess, setShowSuccess] = useState(false);

	const form = useForm({
		defaultValues: initialValue,
		onSubmit: async ({ value }) => {
			if (!token) return showAuthModal();

			const dayPlaceIds =
				value.jobPlaceIds && value.jobPlaceIds.length > 0
					? value.jobPlaceIds
					: value.jobPlaceId
						? [value.jobPlaceId]
						: [];

			const expandedShifts = value.shifts.flatMap(
				({ jobPlaceIds, ...shift }) => {
					const effectivePlaceIds =
						jobPlaceIds !== undefined
							? jobPlaceIds
							: shift.jobPlaceId
								? [shift.jobPlaceId]
								: dayPlaceIds;

					let targetPlaceIds: (string | null)[];
					if (effectivePlaceIds.length > 0) {
						targetPlaceIds = Array.from(new Set(effectivePlaceIds));
					} else if (jobPlaces.length > 0) {
						// "Tất cả địa điểm": create a shift for each of the job's places
						targetPlaceIds = jobPlaces.map((p) => p.id);
					} else {
						targetPlaceIds = [null];
					}

					return targetPlaceIds.map((targetPlaceId) => ({
						...shift,
						jobPlaceId: targetPlaceId,
					}));
				},
			);

			await ShiftApi.create({
				...value,
				recurrenceRule: undefined,
				jobPlaceId: undefined,
				jobPlaceIds: undefined,
				token,
				jobId,
				shifts: expandedShifts.map(
					({ workDurationMinutes, startTime, endTime, ...shift }) => ({
						...shift,
						recurrenceRule:
							shift.recurrenceRule === null
								? undefined
								: (shift.recurrenceRule ?? value.recurrenceRule),
						// Switched on, then the time or a repeat changed: it
						// no longer qualifies, so it goes as not urgent.
						isUrgent:
							!!shift.isUrgent &&
							canShiftBeUrgent(value, { ...shift, startTime, endTime }),
						// The times go over the wire as ISO strings either way;
						// converting here is what lets the payload stay typed.
						startTime: startTime.toISOString(),
						endTime: endTime.toISOString(),
						// The column is a Postgres interval; minutes are only
						// how the form asks for it.
						...(workDurationMinutes
							? { workDuration: toInterval(workDurationMinutes) }
							: {}),
					}),
				),
			});
			await Promise.all([
				refreshJobShifts(jobId),
				refreshEmployerJobs(),
				useJobSearchStore.getState().search({ reset: true, token }),
			]);
			setShowSuccess(true);
		},
	});

	const formValues = useSelector(form.store, (s) => s.values);
	const isSubmitting = useSelector(form.store, (s) => s.isSubmitting);

	// Validate work duration
	const workDurationErrors: Record<number, string> = {};
	formValues.shifts.forEach((shift: ShiftForm["shifts"][0], index: number) => {
		const minutes = shift.workDurationMinutes;
		if (minutes === undefined) return;
		const span = shiftMinutes(shift.startTime, shift.endTime);
		// A duration longer than the shift cannot be worked, and a
		// zero-length one is not a shorter shift, it is a mistake.
		if (minutes <= 0 || minutes > span) {
			workDurationErrors[index] = t("workDuration.error", { minutes: span });
		}
	});

	// Validate max payment amount
	const maxPaymentErrors: Record<number, string> = {};
	formValues.shifts.forEach((shift: ShiftForm["shifts"][0], index: number) => {
		if (
			shift.maxPaymentAmount != null &&
			shift.paymentAmount != null &&
			shift.maxPaymentAmount <= shift.paymentAmount
		) {
			maxPaymentErrors[index] = t("maxPaymentAmount.error", {
				amount: NumberService.addCommaToNumber(shift.paymentAmount),
				defaultValue: `Số tiền tối đa phải lớn hơn ${NumberService.addCommaToNumber(shift.paymentAmount)} đ`,
			});
		}
	});

	function addShift() {
		form.pushFieldValue("shifts", createInitialShift());
	}

	/**
	 * Copies a shift in below the one it came from, so the numbering still
	 * reads in order. Cloned, not shared: the times are Date objects and the
	 * copy has to be editable on its own.
	 */
	function duplicateShift(index: number) {
		const shift = formValues.shifts[index];
		if (!shift) return;
		form.insertFieldValue("shifts", index + 1, structuredClone(shift));
	}

	function removeShift(index: number) {
		form.removeFieldValue("shifts", index);
	}

	function handleChange<K extends keyof ShiftForm>(key: K, value: ShiftForm[K]) {
		(form.setFieldValue as any)(key, value);
		if (key === "recurrenceRule" && !value) {
			formValues.shifts.forEach((s, idx) => {
				if (s.recurrenceRule === null) {
					(form.setFieldValue as any)(`shifts[${idx}].recurrenceRule`, undefined);
				}
			});
		}
		if (key === "jobPlaceIds" && (!Array.isArray(value) || value.length === 0)) {
			formValues.shifts.forEach((s, idx) => {
				if (Array.isArray(s.jobPlaceIds) && s.jobPlaceIds.length === 0) {
					(form.setFieldValue as any)(`shifts[${idx}].jobPlaceIds`, undefined);
					(form.setFieldValue as any)(`shifts[${idx}].jobPlaceId`, undefined);
				}
			});
		}
	}

	function handleChangeShifts<K extends keyof ShiftForm["shifts"][0]>(
		index: number,
		key: K,
		value: ShiftForm["shifts"][0][K],
	) {
		(form.setFieldValue as any)(`shifts[${index}].${key}`, value);
	}

	function handleSubmit() {
		if (Object.keys(workDurationErrors).length > 0) return;
		form.handleSubmit();
	}

	function handleSuccess(action: "go back" | "add more") {
		if (action === "go back") {
			router.back();
		} else if (action === "add more") {
			form.reset();
			setShowSuccess(false);
		}
	}

	return {
		form: formValues,
		formInstance: form,
		canShiftBeUrgent,
		handleSuccess,
		handleChangeShifts,
		handleChange,
		handleSubmit,
		addShift,
		duplicateShift,
		removeShift,
		isSubmiting: isSubmitting,
		showSuccess,
		errors: {
			workDuration: workDurationErrors,
			maxPayment: maxPaymentErrors,
		},
		jobPlaces,
	};
}

