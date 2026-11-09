import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobApi from "@/features/job/api/job.api";
import type { JobWorkerType } from "./job-worker.type";
import { jobWorkerKeys } from "./job-workers.keys";

/** One array for "not read yet", so what is worked out from it stays put. */
const NO_WORKERS: JobWorkerType[] = [];

/**
 * Everyone on a job, applicants and joined alike — one request, shared by the
 * worker list, its pending badge and the pending page.
 */
export function useJobWorkers(jobId: string) {
	const { token } = useAuth();
	return useQuery({
		queryKey: jobWorkerKeys.roster(jobId),
		queryFn: () => JobApi.getWorkers({ jobId, token: token! }),
		enabled: !!token && !!jobId,
	});
}

/** Lower case with the accents off, so "nguyen" finds "Nguyễn". */
const fold = (text: string) =>
	text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

/**
 * A job's workers of one status, narrowed by a search on name or username.
 *
 * Searched here rather than on the server: the roster is already whole, and
 * the endpoint takes no search.
 */
export function useJobWorkersByStatus(
	jobId: string,
	status: JobWorkerType["status"],
	search = "",
) {
	const roster = useJobWorkers(jobId);
	const all = roster.data ?? NO_WORKERS;
	const workers = useMemo(() => {
		const needle = fold(search.trim());
		return all.filter(
			(w) =>
				w.status === status &&
				(!needle ||
					fold(w.name).includes(needle) ||
					fold(w.username).includes(needle)),
		);
	}, [all, status, search]);
	return { roster, all, workers };
}
