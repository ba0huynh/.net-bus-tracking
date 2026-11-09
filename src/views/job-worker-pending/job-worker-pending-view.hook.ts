import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { JobUserStatusTypes } from "@/common/types/entity.type";
import type { JobWorkerType } from "@/features/job-worker-list/job-worker.type";
import { useJobWorkersByStatus } from "@/features/job-worker-list/job-workers.query";

export default function useJobWorkerPendingView() {
	const { id: jobId } = useLocalSearchParams<{ id: string }>();

	const [searchText, setSearchText] = useState("");
	const [isRefreshing, setIsRefreshing] = useState(false);

	// The same roster the worker list read — usually already in hand, so this
	// page opens without a request of its own.
	const { roster, workers: pendingWorkers } = useJobWorkersByStatus(
		jobId,
		JobUserStatusTypes.Pending,
		searchText,
	);

	/**
	 * Pull to refresh: what the server has now, so anyone approved or rejected
	 * on another device drops out. Decisions made in this app already change
	 * the shared roster.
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

	return {
		pendingWorkers,
		isLoading: roster.isLoading,
		isRefreshing,
		handleRefresh,
		searchText,
		setSearchText,
		openWorker,
	};
}
