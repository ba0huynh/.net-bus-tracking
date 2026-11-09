import {
	type EmployerRelationshipFlags,
	patchEmployerProfileRelationship,
} from "@/features/employer-profile/employer-profile.keys";
import { updateWorkerJobs } from "@/features/job/job-detail-worker.keys";
import { useJobSearchStore } from "@/features/job-search/search-job.store";
import { patchProfiles } from "./profile.keys";

/**
 * A follow, mute or block has just been saved: every place that shows this
 * person is told, so none of them keeps offering the opposite.
 *
 * The same person appears as a user profile, as an employer profile, and as
 * the employer on each of their jobs — one relationship, shown three ways.
 * Blocking also takes their jobs out of the search results.
 */
export function syncRelationship(
	userId: string,
	flags: EmployerRelationshipFlags,
) {
	const { isMuted, isBlocked, isFollowing } = flags;
	patchProfiles(
		(u) => u.id === userId,
		(u) => ({
			isMuted: isMuted ?? u.isMuted,
			isBlocked: isBlocked ?? u.isBlocked,
			isFollowing: isFollowing ?? u.isFollowing,
		}),
	);
	patchEmployerProfileRelationship(userId, flags);
	updateWorkerJobs((j) =>
		j.employer.id === userId
			? {
					...j,
					employer: {
						...j.employer,
						isMuted: isMuted ?? j.employer.isMuted,
						isBlocked: isBlocked ?? j.employer.isBlocked,
						isFollowing: isFollowing ?? j.employer.isFollowing,
					},
				}
			: j,
	);
	if (isBlocked) {
		useJobSearchStore.setState((state) => ({
			jobSearch: state.jobSearch.filter((j) => j.employer.id !== userId),
		}));
	}
}
