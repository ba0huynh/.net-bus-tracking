import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { JobUserStatusTypes } from "@/common/types/entity.type";
import type { JobWorkerType } from "@/features/job-worker-list/job-worker.type";
import { useJobWorkersByStatus } from "@/features/job-worker-list/job-workers.query";

export default function useJobWorkerListEmployerView() {
	const { id: jobId, from } = useLocalSearchParams<{ id: string; from?: string }>();

	const [searchText, setSearchText] = useState("");
	const [isRefreshing, setIsRefreshing] = useState(false);

	// One read of the job's roster, shared with the pending page: the joined
	// workers are listed here, and the applicants only light the badge.
	const {
		roster,
		all,
		workers: joinedWorkers,
	} = useJobWorkersByStatus(jobId, JobUserStatusTypes.Joined, searchText);
	const hasPending = all.some((w) => w.status === JobUserStatusTypes.Pending);

	/**
	 * Pull to refresh: what the server has now, so workers approved or removed
	 * on another device drop out. Decisions made in this app — here, on the
	 * pending page, on a worker's profile — already change the shared roster.
	 */
	async function handleRefresh() {
		if (isRefreshing) return;
		setIsRefreshing(true);
		try {
			await roster.refetch();
		} finally {
			setIsRefreshing(false);
		}
	}

	function openWorker(worker: JobWorkerType) {
		router.push(`/employer/jobs/${jobId}/workers/${worker.id}`);
	}

	/** The pending applicants live on their own page now, not in a modal. */
	function openPending() {
		router.push(`/employer/jobs/${jobId}/workers/pending`);
	}

	/** So does the custom-field editor, shared with the job's manage section. */
	function openWorkerFields() {
		router.push(`/employer/jobs/${jobId}/worker-fields`);
	}

	return {
		jobId,
		from,
		joinedWorkers,
		hasPending,
		isLoading: roster.isLoading,
		isRefreshing,
		handleRefresh,
		searchText,
		setSearchText,
		openWorker,
		openPending,
		openWorkerFields,
	};
}
