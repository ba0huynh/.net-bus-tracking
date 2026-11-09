import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { useForm, useSelector } from "@tanstack/react-form";
import type { FormFields } from "@/common/interfaces/Job";
import {
	type JobFieldType,
	JobFieldTypes,
} from "@/common/types/job-field.type";
import { useAuth } from "@/features/auth/hooks/auth.context";
import {
	deleteJobFormFields,
	getJobFormFields,
	saveJobFormFields,
} from "@/features/job/job-form-fields.keys";
import { useJobFormFields } from "@/features/job/job-form-fields.query";
import {
	DRAFT_JOB_ID,
	useJobFormDraftStore,
} from "@/features/job/stores/job-form-draft.store";
import {
	deleteJobWorkerFields,
	saveJobWorkerFields,
} from "@/features/job-worker-field/job-worker-field.keys";
import { useJobWorkerFields } from "@/features/job-worker-field/job-worker-field.query";

const sortByOrder = (fields: FormFields[]) =>
	[...fields].sort((a, b) => a.order - b.order);

const reorder = (fields: FormFields[]) =>
	fields.map((field, index) => ({ ...field, order: index + 1 }));

/** The job's saved form as the cache has it now. */
const selectJobFields = (jobId: string) =>
	sortByOrder(getJobFormFields(jobId) ?? []);

export default function useJobFormView() {
	const { id: jobId } = useLocalSearchParams<{ id: string }>();
	const {
		state: { isLoading: isLoadingAuth },
		token,
		showAuthModal,
	} = useAuth();

	/**
	 * Opened from the create screen, before the job exists. Everything server
	 * side is off the table here: there is no job to read the form from, to
	 * save it against, or to hang worker fields on. The draft store stands in
	 * for all three until the job is created.
	 */
	const isDraft = jobId === DRAFT_JOB_ID;

	const draftFields = useJobFormDraftStore((state) => state.fields);
	const [workerFieldModalFor, setWorkerFieldModalFor] = useState<string | null>(
		null,
	);
	const savedForm = useJobFormFields(jobId, !isDraft);
	// Nothing to fetch for a draft, so it is "loaded" from the first render.
	// A read that failed counts too: an empty editor beats a spinner for ever.
	const wasFetched =
		isDraft || savedForm.data !== undefined || savedForm.isError;
	const savedFields = sortByOrder(savedForm.data ?? []);
	const originalFields = isDraft ? sortByOrder(draftFields) : savedFields;
	// Worker fields are only needed once the picker is opened, or when a
	// question is already tied to one — and a draft has neither, since they
	// belong to a job that does not exist yet.
	const workerFieldList = useJobWorkerFields(
		jobId,
		!isDraft &&
			(workerFieldModalFor !== null ||
				savedFields.some((f) => f.workerFieldId)),
	);
	const draftWorkerFields = useJobFormDraftStore((state) => state.workerFields);
	const workerFields = isDraft
		? draftWorkerFields.map((f) => ({ ...f, jobId }))
		: (workerFieldList.data ?? []);
	const isLoadingWorkerFields = !isDraft && workerFieldList.data === undefined;
	// A draft needs no session: nothing leaves the device until the job does.
	const isLoading = (isLoadingAuth && !isDraft) || !wasFetched;

	// Kept in state, and moved together with every `form.reset(values)`: a
	// memoized object goes stale after a save, and the form then snaps back to
	// it on the next render (the saved question vanished until a reload).
	const [initialValues, setInitialValues] = useState<{ fields: FormFields[] }>(
		() => ({
			fields: isDraft ? sortByOrder(draftFields) : selectJobFields(jobId),
		}),
	);

	const form = useForm({
		defaultValues: initialValues,
	});

	function resetFormTo(values: { fields: FormFields[] }) {
		setInitialValues(values);
		form.reset(values);
	}

	const formValues = useSelector(form.store, (s) => s.values);
	const isDirty = useSelector(form.store, (s) => s.isDirty);
	const fields = formValues.fields;

	const [activeId, setActiveId] = useState<string | null>(null);
	const [errors, setErrors] = useState<Set<string>>(new Set());
	const [isSaving, setIsSaving] = useState(false);
	const [showResetConfirm, setShowResetConfirm] = useState(false);

	// Seed the local draft once this job's fields have been read.
	useEffect(() => {
		if (!wasFetched) return;
		resetFormTo({
			fields: isDraft
				? sortByOrder(useJobFormDraftStore.getState().fields)
				: selectJobFields(jobId),
		});
	}, [wasFetched, jobId, isDraft]);

	function addField() {
		const newField: FormFields = {
			id: `field_${Date.now()}`,
			jobId,
			name: "",
			required: false,
			order: fields.length + 1,
			workerFieldId: null,
			// Text unless the employer says otherwise — the same default the
			// column has, so a question added here matches one added before
			// types existed.
			type: JobFieldTypes.Text,
		};
		form.pushFieldValue("fields", newField);
		setActiveId(newField.id);
	}

	function deleteField(id: string) {
		const next = reorder(fields.filter((f) => f.id !== id));
		form.setFieldValue("fields", next);
		setActiveId(null);
	}

	function moveField(id: string, direction: "up" | "down") {
		const index = fields.findIndex((f) => f.id === id);
		if (direction === "up" && index === 0) return;
		if (direction === "down" && index === fields.length - 1) return;
		const next = [...fields];
		const swap = direction === "up" ? index - 1 : index + 1;
		[next[index], next[swap]] = [next[swap], next[index]];
		form.setFieldValue("fields", reorder(next));
	}

	function updateField(id: string, patch: Partial<FormFields>) {
		if (patch.name !== undefined) {
			setErrors((prev) => {
				const next = new Set(prev);
				next.delete(id);
				return next;
			});
		}
		const next = fields.map((f) => (f.id === id ? { ...f, ...patch } : f));
		form.setFieldValue("fields", next);
	}

	function selectWorkerField(workerFieldId: string) {
		if (workerFieldModalFor)
			updateField(workerFieldModalFor, { workerFieldId });
		setWorkerFieldModalFor(null);
	}

	function handleReset() {
		form.reset();
		setActiveId(null);
		setErrors(new Set());
		setShowResetConfirm(false);
	}

	async function handleSave() {
		const emptyFields = fields.filter((f) => !f.name.trim());
		if (emptyFields.length > 0) {
			setErrors(new Set(emptyFields.map((f) => f.id)));
			return;
		}
		// A draft is saved to the create screen, not to the server: it is sent
		// as part of creating the job, once there is a job to attach it to.
		if (isDraft) {
			setErrors(new Set());
			useJobFormDraftStore.getState().setFields(fields);
			router.replace("/employer/jobs/new");
			return;
		}
		if (!token) {
			showAuthModal();
			return;
		}
		setErrors(new Set());
		setIsSaving(true);

		const originalIds = new Set(originalFields.map((f) => f.id));
		const currentIds = new Set(fields.map((f) => f.id));
		const originalById = new Map(originalFields.map((f) => [f.id, f]));

		const added = fields.filter((f) => !originalIds.has(f.id));
		const deleted = originalFields.filter((f) => !currentIds.has(f.id));
		const modified = fields.filter((f) => {
			const original = originalById.get(f.id);
			if (!original) return false;
			return (
				original.name !== f.name ||
				original.required !== f.required ||
				original.order !== f.order ||
				original.workerFieldId !== f.workerFieldId ||
				// Without this a question switched to an image and not
				// otherwise touched would be left out of the save entirely.
				original.type !== f.type
			);
		});

		try {
			await Promise.all([
				deleteJobFormFields(
					token,
					jobId,
					deleted.map((f) => f.id),
				),
				saveJobFormFields(token, [...added, ...modified]),
			]);
			// Pick up the server-assigned ids so a second save does not
			// re-create the fields that were just added.
			resetFormTo({ fields: selectJobFields(jobId) });
		} catch {
			// Refused — the reason is already a toast. What was typed stays,
			// still unsaved, for another try.
		} finally {
			setIsSaving(false);
		}
	}

	async function handleSaveWorkerFields({
		added,
		deleted,
		modified,
	}: {
		added: { id: string; name: string; type?: JobFieldType }[];
		deleted: { id: string }[];
		modified: { id: string; name: string; type?: JobFieldType }[];
	}) {
		if (isDraft) {
			const store = useJobFormDraftStore.getState();
			const removed = new Set(deleted.map((f) => f.id));
			const renamed = new Map(modified.map((f) => [f.id, f]));
			store.setWorkerFields([
				...store.workerFields
					.filter((f) => !removed.has(f.id))
					.map((f) => ({ ...f, ...renamed.get(f.id) })),
				...added.map(({ id, name, type }) => ({ id, name, type })),
			]);
			// Questions linked to a deleted field lose the link.
			if (removed.size > 0)
				form.setFieldValue(
					"fields",
					fields.map((f) =>
						f.workerFieldId && removed.has(f.workerFieldId)
							? { ...f, workerFieldId: null }
							: f,
					),
				);
			return;
		}
		if (!token) {
			showAuthModal();
			return;
		}
		await Promise.all([
			deleteJobWorkerFields({
				fieldIds: deleted.map((f) => f.id),
				token,
			}),
			saveJobWorkerFields({
				jobId,
				fields: [...added, ...modified],
				token,
			}),
		]);
	}

	return {
		fields,
		isDraft,
		workerFields,
		isLoading,
		isLoadingWorkerFields,
		isSaving,
		isDirty,
		errors,
		activeId,
		setActiveId,
		addField,
		deleteField,
		moveField,
		updateField,
		showResetConfirm,
		setShowResetConfirm,
		handleReset,
		handleSave,
		workerFieldModalFor,
		setWorkerFieldModalFor,
		selectWorkerField,
		handleSaveWorkerFields,
	};
}
