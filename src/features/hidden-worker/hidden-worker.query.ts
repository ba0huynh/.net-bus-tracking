import { useQuery } from "@tanstack/react-query";
import type { ShiftUserExitType } from "@/common/types/entity.type";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobApi from "@/features/job/api/job.api";
import ShiftApi from "@/features/shift/api/shift.api";

/** What the list is narrowed to. Every part is optional and they combine. */
type HiddenWorkerScope = {
	jobId?: string;
	shiftId?: string;
	exit?: ShiftUserExitType;
};

/**
 * Cache keys for the workers who are off a shift or a job, as the employer
 * sees them. One entry per scope and kind of departure.
 */
export const hiddenWorkerKeys = {
	all: ["hidden-workers"] as const,
	list: (scope: HiddenWorkerScope) => ["hidden-workers", scope] as const,
};

/**
 * Both sides at once — who left a shift, and who left the job before reaching
 * one — so the tab counts are right before the tab is opened and switching
 * tabs costs no request.
 *
 * A shift scope has no job-level equivalent — an applicant who never reached
 * a shift cannot be filtered by one — so that call is skipped there and `jobs`
 * is null.
 *
 * Never taken as fresh: a worker restored elsewhere — re-applying, or being
 * accepted back — leaves this list silently, with no push to say so. So every
 * time the screen opens it is read again, with the last answer shown
 * meanwhile.
 */
export function useHiddenWorkers({ jobId, shiftId, exit }: HiddenWorkerScope) {
	const { token } = useAuth();
	return useQuery({
		queryKey: hiddenWorkerKeys.list({ jobId, shiftId, exit }),
		queryFn: async () => {
			const [shifts, jobs] = await Promise.all([
				ShiftApi.getPendingWorkers({
					token: token!,
					hidden: true,
					jobId,
					shiftId,
					// `status` is deliberately left off: on the hidden side it defaults
					// to all, and pinning it to `pending` would drop everyone who was
					// approved or confirmed before they went.
					exit,
				}),
				shiftId
					? Promise.resolve(null)
					: JobApi.getPendingWorkers({
							token: token!,
							hidden: true,
							jobId,
							exit,
						}),
			]);
			// parseData does not throw in a release build, so production has to
			// check for itself that these are lists and not an error body.
			if (!Array.isArray(shifts) || (jobs && !Array.isArray(jobs.jobs))) {
				throw new Error("hidden workers unavailable");
			}
			return { shifts, jobs };
		},
		enabled: !!token,
		staleTime: 0,
	});
}
