import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Toast from "react-native-toast-message";
import type { FormFields } from "@/common/interfaces/Job";
import { isUploadField, JobFieldTypes } from "@/common/types/job-field.type";
import {
	type PickedFile,
	uploadPickedFiles,
} from "@/components/field-upload-input";
import { useAuth } from "@/features/auth/hooks/auth.context";
import type { ApplyError } from "@/features/job/api/job.api.type";
import {
	applyToJob,
	applyToJobShift,
	confirmJobShift,
	setJobHidden,
	setJobShiftHidden,
} from "@/features/job/job-detail-worker.actions";
import { getWorkerJob } from "@/features/job/job-detail-worker.keys";
import { useWorkerJob } from "@/features/job/job-detail-worker.query";
import { fetchJobFormFields } from "@/features/job/job-form-fields.keys";
import type {
	JobDetailWorkerType,
	WorkerShiftType,
} from "@/features/job/types/job-detail-worker.type";
import { isUserIdVerified } from "@/features/verification/verification-status";
import { invalidateShiftDetailWorker } from "@/views/shift-detail-worker/shift-detail-worker.query";

export default function useJobDetailWorkerView() {
	const { t } = useTranslation();
	const {
		state: { auth },
		showAuthModal,
	} = useAuth();
	const { jobId } = useLocalSearchParams();
	const id = Array.isArray(jobId) ? jobId[0] : jobId;

	// Re-read every time the job is opened, with the copy in hand on screen
	// meanwhile — see `useWorkerJob`.
	const detail = useWorkerJob(id);
	const job = detail.data ?? undefined;

	// ── Apply flow state ──────────────────────────────────────────────────────
	const [form, setForm] = useState<FormFields[]>([]);
	const [formValues, setFormValues] = useState<Record<string, string>>({});
	const [formFiles, setFormFiles] = useState<Record<string, PickedFile[]>>({});
	const [formErrors, setFormErrors] = useState<Record<string, string>>({});
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [idVisibilityConsent, setIdVisibilityConsent] = useState(false);
	const [showIdConsentConfirm, setShowIdConsentConfirm] = useState(false);
	const [showInstantApprovalConfirm, setShowInstantApprovalConfirm] =
		useState(false);
	const [processingShifts, setProcessingShifts] = useState<
		Record<string, boolean>
	>({});
	const pendingShiftRef = useRef<WorkerShiftType | undefined>(undefined);
	const instantApprovalShiftRef = useRef<WorkerShiftType | undefined>(
		undefined,
	);

	/**
	 * Shown once a re-application goes through. A worker who was off the job
	 * does not raise a fresh alert for the employer, so leaving them to wait
	 * for an answer that is never coming is the thing to avoid here.
	 *
	 * `shiftId` is the row they acted on, and decides whether the offer to
	 * hide covers the shift or the whole job. Null when nothing is pending.
	 */
	const [reapplyNotice, setReapplyNotice] = useState<{
		shiftId?: string;
	} | null>(null);
	/** Whether the job carried an exit when this apply started. */
	const jobWasExitedRef = useRef(false);

	const sortedFields = [...form].sort((a, b) => a.order - b.order);

	const [isRefreshing, setIsRefreshing] = useState(false);

	/**
	 * Puts the job back into search. Only ever called from the banner, which
	 * is the single place a hidden job can be recovered from.
	 */
	async function handleUnhide() {
		if (!job || !auth) return;
		await setJobHidden({
			jobId: job.id,
			token: auth.session.token,
			hidden: false,
		});
	}

	async function handleRefresh() {
		setIsRefreshing(true);
		try {
			await detail.refetch();
		} finally {
			setIsRefreshing(false);
		}
	}

	// ── Shifts ────────────────────────────────────────────────────────────────

	const isShiftProcessing = (shiftId: string) => !!processingShifts[shiftId];

	async function applyShift(shift: WorkerShiftType) {
		if (!job) return;
		if (!auth) return showAuthModal();
		const shiftId = shift.id;
		// Read before the call: the exit is cleared as soon as it lands.
		const wasExited = !!shift.exit || jobWasExitedRef.current;

		setProcessingShifts((prev) => ({ ...prev, [shiftId]: true }));
		await applyToJobShift({
			shiftId,
			token: auth.session.token,
			jobId: job.id,
		});

		setProcessingShifts((prev) => {
			const next = { ...prev };
			delete next[shiftId];
			return next;
		});

		jobWasExitedRef.current = false;
		if (wasExited) setReapplyNotice({ shiftId });
	}

	async function processShift(shiftId: string, shiftData?: WorkerShiftType) {
		// The cached copy rather than this render's: an apply just before this
		// has already changed the worker's standing on the job.
		const jobUpdated = job ? getWorkerJob(job.id) : undefined;
		if (!jobUpdated) return;
		const shift = shiftData ?? jobUpdated.shifts?.find((s) => s.id === shiftId);
		if (!shift) return;
		if (shift.status === "approved") {
			if (!auth) return showAuthModal();
			setProcessingShifts((prev) => ({ ...prev, [shiftId]: true }));
			const confirmed = await confirmJobShift({
				shiftId,
				token: auth.session.token,
				jobId: jobUpdated.id,
			});
			if (confirmed) await invalidateShiftDetailWorker(shiftId);
			setProcessingShifts((prev) => {
				const next = { ...prev };
				delete next[shiftId];
				return next;
			});
			return;
		}

		const isFull =
			!!shift.numberOfWorkers &&
			shift.currentWorkerCount >= shift.numberOfWorkers;

		// Joining is instant — ask before committing the worker to the shift.
		// A full shift is different: the server keeps the application pending as
		// standby, so there is no immediate commitment to confirm.
		if (
			!isFull &&
			!shift.approvalRequired &&
			(!jobUpdated.approvalRequired || jobUpdated.status === "joined")
		) {
			instantApprovalShiftRef.current = shift;
			setShowInstantApprovalConfirm(true);
			return;
		}

		await applyShift(shift);
	}

	// ── Applying to the job ───────────────────────────────────────────────────

	/**
	 * Turns one apply outcome into screen state. The server answers 200 for
	 * every outcome and has already shown its translated `message`, so this
	 * only decides what the screen does next; it returns true when the
	 * application did not go through and the flow has to stop.
	 */
	function handleApplyRefusal(error?: ApplyError) {
		if (!error) return false;
		switch (error) {
			// The two recoverable ones keep the pending shift: the retry they
			// lead to is meant to carry the whole flow through.
			case "id-consent-required":
				setShowIdConsentConfirm(true);
				break;
			case "identity-verification-required":
				// Normally caught before the request; this is the job having
				// turned the requirement on after the screen loaded it.
				pendingShiftRef.current = undefined;
				router.push("/verification");
				break;
			case "missing-required-form":
				// The form on screen was behind the job's real one; reopen it
				// with whatever the server has now.
				if (job)
					fetchJobFormFields(job.id, { fresh: true })
						.then(setForm)
						.catch(() => {});
				break;
			case "was-applied":
				// Already on the job — pull the real status in so the screen
				// stops offering to apply.
				pendingShiftRef.current = undefined;
				handleRefresh();
				break;
			case "user-not-found":
				pendingShiftRef.current = undefined;
				showAuthModal();
				break;
		}
		return true;
	}

	/**
	 * Raises the job-scoped notice when no shift step will raise its own.
	 * Clears the flag either way, so a cancelled flow cannot leave it armed
	 * for the next, unrelated application.
	 */
	function settleJobReapplyNotice() {
		if (jobWasExitedRef.current) setReapplyNotice({});
		jobWasExitedRef.current = false;
	}

	async function executeApply(agreed: boolean) {
		if (!auth || !job) return;
		const fetchedForm = await fetchJobFormFields(job.id);

		if (fetchedForm.length === 0) {
			const res = await applyToJob({
				jobId: job.id,
				token: auth.session.token,
				idVisibilityConsent: agreed,
			});

			if (handleApplyRefusal(res.data.error)) return;

			const pendingShift = pendingShiftRef.current;
			if (pendingShift) {
				pendingShiftRef.current = undefined;
				await processShift(pendingShift.id, pendingShift);
			} else settleJobReapplyNotice();
		}
		setForm(fetchedForm);
	}

	async function handleApply(shift?: WorkerShiftType) {
		if (!job) return;
		if (!auth) return showAuthModal();

		pendingShiftRef.current = shift;
		// Captured at the tap: by the time the apply lands the exit is gone,
		// and this is the only thing that tells a re-application apart from a
		// first one.
		jobWasExitedRef.current = !!job.exit;

		if (job.requiresIdVisibilityConsent && !idVisibilityConsent) {
			setShowIdConsentConfirm(true);
			return;
		}
		if (job.requiresIdentityVerification && !isUserIdVerified(auth.user)) {
			pendingShiftRef.current = undefined;
			return router.push("/verification");
		}
		await executeApply(idVisibilityConsent);
	}

	// ── Application form ──────────────────────────────────────────────────────

	function handleFieldChange(fieldId: string, value: string) {
		setFormValues((prev) => ({ ...prev, [fieldId]: value }));
		if (formErrors[fieldId]) {
			setFormErrors((prev) => ({ ...prev, [fieldId]: "" }));
		}
	}

	/**
	 * The answer to an image or video field: storage keys, not text.
	 *
	 * Kept apart from `formValues` rather than serialised into it, because the
	 * two go to different columns on the server and only one of them is
	 * something a person typed.
	 */
	function handleFieldFilesChange(fieldId: string, files: PickedFile[]) {
		setFormFiles((prev) => ({ ...prev, [fieldId]: files }));
		if (formErrors[fieldId]) {
			setFormErrors((prev) => ({ ...prev, [fieldId]: "" }));
		}
	}

	function closeForm() {
		setForm([]);
		setFormValues({});
		setFormFiles({});
		setFormErrors({});
		// Abandoning the form applies for nothing, so the notice disarms with
		// it rather than waiting to fire on some later application.
		jobWasExitedRef.current = false;
	}

	function validate() {
		const errors: Record<string, string> = {};
		form.forEach((field) => {
			// An upload field is answered with files and no text, so checking
			// the text box alone would fail every image question.
			const answered = isUploadField(field.type ?? JobFieldTypes.Text)
				? (formFiles[field.id]?.length ?? 0) > 0
				: Boolean(formValues[field.id]?.trim());
			if (field.required && !answered) {
				errors[field.id] = t("validation.required", {
					defaultValue: "This field is required",
				});
			}
		});
		setFormErrors(errors);
		return Object.keys(errors).length === 0;
	}

	/** Sends the filled form. Resolves true when the application was refused. */
	async function submitApplication(
		target: JobDetailWorkerType,
		token: string,
		files: Record<string, PickedFile[]>,
	) {
		const res = await applyToJob({
			jobId: target.id,
			token,
			idVisibilityConsent,
			form: form.map((f) => ({
				value: formValues[f.id],
				keys: files[f.id]
					?.map((file) => file.key)
					.filter((key): key is string => !!key),
				formId: f.id,
			})),
		});
		return res.data.error;
	}

	/**
	 * Uploads the files picked on upload fields, and hands back their keys.
	 *
	 * Only now, at submit — the picker keeps everything on the device until the
	 * worker actually sends the form, so starting one and walking away leaves
	 * nothing in storage. The result goes straight back into state: a submit
	 * that is refused and retried then reuses the files already sent instead of
	 * uploading them again.
	 */
	async function uploadFormFiles(target: JobDetailWorkerType, token: string) {
		const uploaded: Record<string, PickedFile[]> = {};
		for (const field of form) {
			const files = formFiles[field.id];
			if (!files?.length) continue;
			uploaded[field.id] = await uploadPickedFiles(files, {
				type: field.type ?? JobFieldTypes.Text,
				storagePrefix: `jobs/${target.id}/form/${field.id}`,
				token,
			});
		}
		setFormFiles((prev) => ({ ...prev, ...uploaded }));
		return uploaded;
	}

	async function handleSubmitForm() {
		if (!auth || !job) return;
		if (!validate()) return;

		setIsSubmitting(true);
		let files: Record<string, PickedFile[]>;
		try {
			files = await uploadFormFiles(job, auth.session.token);
		} catch (e) {
			// Nothing was applied for, so the form stays open with every answer
			// still in it — the worker only has to try again.
			console.warn("[apply] upload failed:", e);
			Toast.show({ type: "error", text1: t("comp:fieldUpload.uploadFailed") });
			setIsSubmitting(false);
			return;
		}
		const error = await submitApplication(job, auth.session.token, files);

		if (error) {
			setFormValues({});
			setFormFiles({});
			setIsSubmitting(false);
			// Closes the form for every refusal except the one that needs it
			// reopened with the fields the server expects.
			if (error !== "missing-required-form") setForm([]);
			handleApplyRefusal(error);
			return;
		}

		const pendingShift = pendingShiftRef.current;
		if (pendingShift) {
			pendingShiftRef.current = undefined;
			await processShift(pendingShift.id, pendingShift);
		} else settleJobReapplyNotice();
		setForm([]);
		setFormValues({});
		setFormFiles({});
		setIsSubmitting(false);
	}

	// ── Confirm modals ────────────────────────────────────────────────────────

	async function handleConfirmIdConsent() {
		setShowIdConsentConfirm(false);
		setIdVisibilityConsent(true);
		if (job?.requiresIdentityVerification && !isUserIdVerified(auth?.user)) {
			pendingShiftRef.current = undefined;
			return router.push("/verification");
		}
		await executeApply(true);
	}

	function handleCancelInstantApproval() {
		setShowInstantApprovalConfirm(false);
		instantApprovalShiftRef.current = undefined;
		// Nothing was applied for, so the armed notice must not carry over to
		// whatever they do next.
		jobWasExitedRef.current = false;
	}

	// ── After a re-application ────────────────────────────────────────────────

	function handleDismissReapplyNotice() {
		setReapplyNotice(null);
	}

	/**
	 * Takes the thing they just re-applied to out of their search — the offer
	 * for someone who would rather not keep seeing it while they chase the
	 * employer. Scoped to whichever of the two they acted on.
	 */
	async function handleHideFromReapplyNotice() {
		const notice = reapplyNotice;
		setReapplyNotice(null);
		if (!notice || !job || !auth) return;
		if (notice.shiftId)
			await setJobShiftHidden({
				jobId: job.id,
				shiftId: notice.shiftId,
				token: auth.session.token,
				hidden: true,
			});
		else
			await setJobHidden({
				jobId: job.id,
				token: auth.session.token,
				hidden: true,
			});
	}

	async function handleConfirmInstantApproval() {
		setShowInstantApprovalConfirm(false);
		const shift = instantApprovalShiftRef.current;
		instantApprovalShiftRef.current = undefined;
		if (!shift) return;
		await applyShift(shift);
	}

	return {
		job,
		handleUnhide,
		// pull to refresh
		isRefreshing,
		handleRefresh,
		// apply flow
		handleApply,
		processShift,
		isShiftProcessing,
		// application form modal
		formFields: sortedFields,
		formValues,
		formFiles,
		formErrors,
		isSubmitting,
		handleFieldChange,
		handleFieldFilesChange,
		handleSubmitForm,
		closeForm,
		// confirm modals
		showIdConsentConfirm,
		setShowIdConsentConfirm,
		handleConfirmIdConsent,
		showInstantApprovalConfirm,
		handleCancelInstantApproval,
		handleConfirmInstantApproval,
		// after a re-application
		reapplyNotice,
		handleDismissReapplyNotice,
		handleHideFromReapplyNotice,
	};
}
