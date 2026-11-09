import { router, useLocalSearchParams } from "expo-router";
import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";
import { useMemo, useState } from "react";
import { useForm, useSelector } from "@tanstack/react-form";
import getChangedFields from "@/common/functions/getChangeFields";
import {
	type RecurrenceAction,
	RecurrenceActions,
} from "@/common/types/action.type";
import { ShiftUserStatusTypes } from "@/common/types/entity.type";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useEmployerJobDetail } from "@/features/job/job-detail-employer.query";
import { queryClient } from "@/features/query/query-client";
import ShiftApi from "@/features/shift/api/shift.api";
import { updateShift } from "@/features/shift-detail-employer/shift-detail.actions";
import { shiftDetailKeys } from "@/features/shift-detail-employer/shift-detail.keys";
import { useShiftDetail } from "@/features/shift-detail-employer/shift-detail.query";
import type { ShiftDetailEmployerType } from "@/features/shift-detail-employer/shift-detail-employer.type";
import useTranslate from "@/hooks/translate.hook";
import { toDayjs } from "@/services/date.service";
import NumberService from "@/services/Number";

/**
 * What an employer may still change on a shift that exists: nothing a worker
 * took it for. The hours, the pay and the work duration are fixed — to change
 * those the shift is cancelled and a new one posted, which is what the cancel
 * button on this screen is for.
 */
type EditableFields = Pick<
	ShiftDetailEmployerType,
	| "notes"
	| "numberOfWorkers"
	| "approvalRequired"
	| "isUrgent"
	| "lockTime"
	| "maxPaymentAmount"
>;

export default function useShiftEditView() {
	const { shiftId, jobId } = useLocalSearchParams<{
		shiftId: string;
		from?: string;
		jobId?: string;
	}>();
	const { token } = useAuth();

	// The same cached shift the detail screen behind this one shows. Opened
	// cold — a deep link, or a reload — it is read here.
	const shift = useShiftDetail(shiftId).data;
	const jobQuery = useEmployerJobDetail(shift?.jobId);
	const jobPlaces =
		(jobQuery.data?.places as unknown as {
			id: string;
			placeId?: string;
			name?: string | null;
			address?: string;
		}[]) ?? [];


	const defaultValues: EditableFields = useMemo(
		() => ({
			notes: shift?.notes ?? null,
			numberOfWorkers: shift?.numberOfWorkers ?? null,
			approvalRequired: shift?.approvalRequired ?? false,
			isUrgent: shift?.isUrgent ?? false,
			lockTime: shift?.lockTime ?? null,
			maxPaymentAmount: shift?.maxPaymentAmount ?? null,
		}),
		[
			shift?.notes,
			shift?.numberOfWorkers,
			shift?.approvalRequired,
			shift?.isUrgent,
			shift?.lockTime,
			shift?.maxPaymentAmount,
		],
	);

	const form = useForm({
		defaultValues,
	});

	const formValues = useSelector(form.store, (s) => s.values);
	const isDirty = useSelector(form.store, (s) => s.isDirty);

	const [isSaving, setIsSaving] = useState(false);
	const [showRecurrenceDialog, setShowRecurrenceDialog] = useState(false);
	const [showCancelConfirm, setShowCancelConfirm] = useState(false);
	const [showRecurrenceCancel, setShowRecurrenceCancel] = useState(false);
	const [isCancelling, setIsCancelling] = useState(false);
	/** What the employer tells the workers, if anything — the body of their notification. */
	const [cancelReason, setCancelReason] = useState("");

	const formData: ShiftDetailEmployerType | null = shift
		? { ...shift, ...formValues }
		: null;
	const isLoading = !formData;

	// ── Derived ─────────────────────────────────────────────────────────────

	const startTime = shift ? toDayjs(shift.startTime) : null;
	const endTime = shift ? toDayjs(shift.endTime) : null;
	const lockTime = formData?.lockTime ? toDayjs(formData.lockTime) : null;

	const { t } = useTranslate("view:shiftEdit.");

	const maxPaymentError = useMemo(() => {
		if (
			formData?.maxPaymentAmount != null &&
			formData?.paymentAmount != null &&
			formData.maxPaymentAmount <= formData.paymentAmount
		) {
			return t("maxPaymentAmountError", {
				amount: NumberService.addCommaToNumber(formData.paymentAmount),
				defaultValue: `Số tiền tối đa phải lớn hơn ${NumberService.addCommaToNumber(formData.paymentAmount)} đ`,
			});
		}
		return null;
	}, [formData?.maxPaymentAmount, formData?.paymentAmount, t]);

	const isMaxPaymentInvalid = !!maxPaymentError;

	const canSave = isDirty && !isSaving && !isCancelling && !isMaxPaymentInvalid;

	/** "4h 0m" — how long the shift runs. */
	const duration = (() => {
		if (!startTime || !endTime) return "";
		const mins = endTime.diff(startTime, "minutes");
		if (mins <= 0) return "";
		return `${Math.floor(mins / 60)}h ${mins % 60}m`;
	})();

	const totalAmount =
		formData?.numberOfWorkers && formData?.paymentAmount
			? formData.numberOfWorkers * formData.paymentAmount
			: null;
	const maxTotalAmount =
		formData?.numberOfWorkers &&
		formData?.maxPaymentAmount &&
		formData.maxPaymentAmount > (formData.paymentAmount ?? 0)
			? formData.numberOfWorkers * formData.maxPaymentAmount
			: null;

	/** Finished or already cancelled: nothing left to call off. */
	const canCancel = shift?.status === "in_progress";

	/**
	 * Everyone a cancellation is announced to: the workers holding a place.
	 * An applicant still waiting is not told — the same rule as the server.
	 */
	const workerCount = (shift?.workers ?? []).filter(
		(worker) =>
			worker.status === ShiftUserStatusTypes.Approved ||
			worker.status === ShiftUserStatusTypes.Confirmed,
	).length;

	// ── Handlers ────────────────────────────────────────────────────────────

	function patchForm(patch: Partial<EditableFields>) {
		for (const [key, value] of Object.entries(patch)) {
			form.setFieldValue(key as keyof EditableFields, value as any);
		}
	}

	async function performUpdate(recurrenceAction?: RecurrenceAction) {
		if (!token || !shift || !isDirty) return;
		setIsSaving(true);
		try {
			const changedFields = getChangedFields(defaultValues as any, formValues as any);
			await updateShift({
				shiftId: shift.id,
				type: recurrenceAction as any,
				token,
				...changedFields,
			} as any);
			setShowRecurrenceDialog(false);
			// The detail screen behind this one reads the same cached shift, so
			// it is already showing the new values by the time it comes back.
			goBackOrHome(`/employer/shifts/${shiftId}/edit`);
		} finally {
			setIsSaving(false);
		}
	}

	/** The recurrence scope first, for a shift in a series; then the write. */
	async function handleSave() {
		if (!canSave) return;
		if (formData?.recurrenceId) return setShowRecurrenceDialog(true);
		await performUpdate();
	}

	/** After the employer says yes: the scope for a series, then the cancel. */
	async function handleCancelShift() {
		setShowCancelConfirm(false);
		if (shift?.recurrenceId) return setShowRecurrenceCancel(true);
		await performCancel(RecurrenceActions.Single);
	}

	async function performCancel(type: RecurrenceAction) {
		if (!token || !shift || isCancelling) return;
		setIsCancelling(true);
		try {
			const isCancelled = await ShiftApi.delete({
				shiftId: shift.id,
				type,
				token,
				// Optional: left empty, the workers get a plain "the shift was cancelled".
				reason: cancelReason.trim() || undefined,
			});
			setShowRecurrenceCancel(false);
			if (!isCancelled) return;
			// Past the detail screen as well: it is a cancelled shift's page
			// now, and has nothing left to show.
			if (router.canDismiss()) router.dismiss(2);
			else router.replace("/");
			queryClient.removeQueries({ queryKey: shiftDetailKeys.detail(shift.id) });
		} finally {
			setIsCancelling(false);
		}
	}

	return {
		shiftId,
		jobId: shift?.jobId || jobId,
		formData,
		isLoading,
		startTime,
		endTime,
		lockTime,
		duration,
		totalAmount,
		maxTotalAmount,
		isSaving,
		canSave,
		patchForm,
		handleSave,
		workerCount,
		canCancel,
		cancelReason,
		setCancelReason,
		showRecurrenceDialog,
		setShowRecurrenceDialog,
		performUpdate,
		showCancelConfirm,
		setShowCancelConfirm,
		handleCancelShift,
		showRecurrenceCancel,
		setShowRecurrenceCancel,
		performCancel,
		isCancelling,
		jobPlaces,
		maxPaymentError,
	};
}

