import {
	type JobUserStatusType,
	JobUserStatusTypes,
} from "@/common/types/entity.type";
import API_ROUTES from "@/constants/route";
import { patchEmployerJob } from "@/features/job/employer-jobs.keys";
import api from "@/utils/api";
import { getJobWorkers, updateJobWorkers } from "./job-workers.keys";

const endPoint = API_ROUTES.employer.jobs;

/**
 * The employer's decision about one worker on a job: `joined` approves an
 * applicant, `null` takes them off the job — a rejection for an applicant, a
 * removal for someone already on it.
 *
 * The cached roster is patched with the outcome, so every screen showing it —
 * the worker list, the pending page — is in step without re-reading.
 */
export async function setJobWorkerStatus(
	token: string,
	{
		jobId,
		workerId,
		status,
		reason,
	}: {
		jobId: string;
		workerId: string;
		status: JobUserStatusType | null;
		/** Why they are let go; the worker is notified only when there is one. */
		reason?: string;
	},
) {
	await api.fetch(endPoint.detail(jobId).workers.detail(workerId).status, {
		method: "PUT",
		body: { status, reason },
		token,
	});
	updateJobWorkers(jobId, (workers) =>
		status
			? workers.map((w) => (w.id === workerId ? { ...w, status } : w))
			: workers.filter((w) => w.id !== workerId),
	);

	// The last applicant approved: the job list's "has applicants" mark goes.
	// Only when the roster is in hand — without it, whether anyone is still
	// waiting is not known.
	const roster = getJobWorkers(jobId);
	if (
		status === JobUserStatusTypes.Joined &&
		roster &&
		!roster.some((w) => w.status === JobUserStatusTypes.Pending)
	) {
		patchEmployerJob(jobId, { hasPendingWorkers: false });
	}
}
