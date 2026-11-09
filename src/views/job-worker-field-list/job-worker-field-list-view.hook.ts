import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { deleteJobWorkerFields } from "@/features/job-worker-field/job-worker-field.keys";
import { jobFormFieldKeys } from "@/features/job/job-form-fields.keys";
import { useJobFormFields } from "@/features/job/job-form-fields.query";
import { queryClient } from "@/features/query/query-client";
import type { FormFields } from "@/common/interfaces/Job";
import { useJobWorkerFields } from "@/features/job-worker-field/job-worker-field.query";
import {
	DRAFT_JOB_ID,
	useJobFormDraftStore,
} from "@/features/job/stores/job-form-draft.store";
import useRefetchOnFocus from "@/features/query/refetch-on-focus.hook";

export default function useJobWorkerFieldListView() {
	const { id: jobId } = useLocalSearchParams<{ id: string }>();
	const { token } = useAuth();

	const [isRefreshing, setIsRefreshing] = useState(false);
	const [deletingId, setDeletingId] = useState<string | null>(null);
	const [confirmId, setConfirmId] = useState<string | null>(null);

	// Opened from the create screen: the fields live in the draft store until
	// the job exists.
	const isDraft = jobId === DRAFT_JOB_ID;
	const draftFields = useJobFormDraftStore((state) => state.workerFields);

	const list = useJobWorkerFields(jobId, !isDraft);
	const { refetch } = list;
	const isLoading = !isDraft && list.data === undefined && !list.isError;
	// The endpoint gives no order and there is no `order` column, so the
	// screen picks one rather than letting rows move between reads.
	const fields = [...(isDraft ? draftFields : (list.data ?? []))].sort((a, b) =>
		a.name.localeCompare(b.name),
	);

	const reload = useCallback(async () => {
		if (!token || isDraft) return;
		await refetch();
	}, [token, refetch, isDraft]);

	/**
	 * On every visit: the form page pushes on top of this one. A create or a
	 * rename made there is already in the list; this catches what changed
	 * anywhere else.
	 */
	useRefetchOnFocus(reload);

	async function handleRefresh() {
		if (isRefreshing) return;
		setIsRefreshing(true);
		try {
			await reload();
		} finally {
			setIsRefreshing(false);
		}
	}

	const confirmTarget = fields.find((f) => f.id === confirmId) ?? null;

	// The form questions tied to the field about to go, by name.
	const draftQuestions = useJobFormDraftStore((state) => state.fields);
	const savedQuestions = useJobFormFields(jobId, !isDraft).data;
	const linkedQuestions = (isDraft ? draftQuestions : (savedQuestions ?? []))
		.filter((q) => !!confirmTarget && q.workerFieldId === confirmTarget.id)
		.map((q) => q.name);

	async function handleDelete() {
		if (isDraft) {
			if (!confirmTarget) return;
			useJobFormDraftStore
				.getState()
				.setWorkerFields(draftFields.filter((f) => f.id !== confirmTarget.id));
			setConfirmId(null);
			unlinkQuestions(confirmTarget.id);
			return;
		}
		if (!token || !confirmTarget) return;
		const { id } = confirmTarget;
		setConfirmId(null);
		setDeletingId(id);
		try {
			await deleteJobWorkerFields({ fieldIds: [id], token });
			unlinkQuestions(id);
		} finally {
			setDeletingId(null);
		}
	}

	/** The server nulls the link; the cached questions have to follow. */
	function unlinkQuestions(workerFieldId: string) {
		if (isDraft) {
			const store = useJobFormDraftStore.getState();
			store.setFields(
				store.fields.map((q) =>
					q.workerFieldId === workerFieldId ? { ...q, workerFieldId: null } : q,
				),
			);
			return;
		}
		queryClient.setQueryData<FormFields[]>(
			jobFormFieldKeys.job(jobId),
			(current) =>
				current?.map((q) =>
					q.workerFieldId === workerFieldId ? { ...q, workerFieldId: null } : q,
				),
		);
	}

	function openCreate() {
		router.push(`/employer/jobs/${jobId}/worker-fields/new`);
	}

	/** The same form page, told which field it is editing. */
	function openRename(fieldId: string) {
		router.push(`/employer/jobs/${jobId}/worker-fields/new?fieldId=${fieldId}`);
	}

	return {
		fields,
		isLoading,
		isRefreshing,
		handleRefresh,
		deletingId,
		confirmTarget,
		linkedQuestions,
		setConfirmId,
		handleDelete,
		openCreate,
		openRename,
	};
}
