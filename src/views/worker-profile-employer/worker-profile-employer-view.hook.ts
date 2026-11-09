import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";
import { useCallback, useState } from "react";
import {
	IdVerificationStatusTypes,
	JobUserStatusTypes,
} from "@/common/types/entity.type";
import { useAuth } from "@/features/auth/hooks/auth.context";
import type { WorkerProfileEmployerType } from "@/features/job/types/worker-profile-employer.type";
import {
	useWorkerProfileEmployer,
	workerProfileEmployerKeys,
} from "@/features/job/worker-profile-employer.query";
import { setJobWorkerStatus } from "@/features/job-worker-list/job-workers.actions";
import { useCanReview } from "@/features/review/hooks/use-can-review";
import { postReview } from "@/features/review/review.actions";
import { isUserIdVerified } from "@/features/verification/verification-status";

type Action = "approve" | "reject";

export default function useWorkerProfileEmployerView() {
	const {
		id: jobId,
		workerId,
		shiftId,
	} = useLocalSearchParams<{
		id: string;
		workerId: string;
		/** Set when the profile is opened from a shift: adds that shift's section. */
		shiftId?: string;
	}>();
	const {
		token,
		state: { auth },
		showAuthModal,
	} = useAuth();
	const queryClient = useQueryClient();

	const { data, isError, refetch } = useWorkerProfileEmployer(
		jobId,
		workerId,
		shiftId,
	);
	const profile = data ?? null;
	const [isRefreshing, setIsRefreshing] = useState(false);
	const [action, setAction] = useState<Action | null>(null);

	// `refetch` asks even while the query is still waiting for the session, so
	// the wait is repeated here.
	const fetchProfile = useCallback(async () => {
		if (!token) return;
		await refetch();
	}, [token, refetch]);

	// Asked again on approval: a pending applicant becomes reviewable then.
	const canReview = useCanReview(workerId, profile?.application.status);

	async function handleRefresh() {
		setIsRefreshing(true);
		await fetchProfile();
		setIsRefreshing(false);
	}

	/**
	 * Approve keeps the worker on the job as joined; reject takes them off it
	 * entirely — the same two outcomes the worker card offers, so the list
	 * store stays in step either way.
	 */
	async function handleAction(next: Action) {
		if (!token || action) return;
		setAction(next);
		try {
			await setJobWorkerStatus(token, {
				jobId,
				workerId,
				status: next === "approve" ? JobUserStatusTypes.Joined : null,
			});
			if (next === "reject") {
				// Nothing left to show: they are no longer on this job.
				goBackOrHome(`/employer/jobs/${jobId}/workers/${workerId}`);
				return;
			}
			queryClient.setQueryData<WorkerProfileEmployerType>(
				workerProfileEmployerKeys.detail(jobId, workerId, shiftId),
				(current) =>
					current
						? {
								...current,
								application: {
									...current.application,
									status: JobUserStatusTypes.Joined,
								},
							}
						: current,
			);
		} finally {
			setAction(null);
		}
	}

	/**
	 * Opens the private room with this worker, creating it if there is none —
	 * `/chat/join/:userId` resolves the room and replaces itself with it, the
	 * same entry point the job search card uses.
	 */
	function handleMessage() {
		if (!auth) return showAuthModal();
		router.push(`/chat/join/${workerId}`);
	}

	/**
	 * This screen shows the reviews about the worker that came with the
	 * profile; the page has the full list and what they have written about
	 * their own employers.
	 */
	function handleSeeAllReviews() {
		router.push(`/reviews/${workerId}`);
	}

	// ── Reviewing the worker ────────────────────────────────────────────────

	const [isReviewOpen, setIsReviewOpen] = useState(false);
	const [isSubmittingReview, setIsSubmittingReview] = useState(false);
	const [showVerifyConfirm, setShowVerifyConfirm] = useState(false);
	/**
	 * One review per (reviewer, reviewee) pair, so the employer's own entry in
	 * the list is what "edit" reopens.
	 */
	const myReview =
		profile?.reviews.items.find(
			(review) => review.reviewer.id === auth?.user.id,
		) ?? null;

	function openReview() {
		// The server refuses a review from an unverified account with a 400 and
		// a hardcoded English message; ask for verification instead of failing.
		if (!isUserIdVerified(auth?.user)) return setShowVerifyConfirm(true);
		setIsReviewOpen(true);
	}

	async function handleSubmitReview({
		rating,
		comment,
	}: {
		rating: number;
		comment: string;
	}) {
		if (!token || isSubmittingReview) return;
		setIsSubmittingReview(true);
		try {
			// Also put into the cached review lists, so the worker's review page
			// does not keep showing the previous rating.
			await postReview(token, {
				revieweeId: workerId,
				rating,
				comment: comment.trim() || undefined,
			});
			setIsReviewOpen(false);
			// count and average are computed server-side; refetch rather than
			// trying to re-average here.
			await fetchProfile();
		} catch {
			// The API layer surfaces the server's message; leave the sheet open
			// so the employer can retry without retyping.
		} finally {
			setIsSubmittingReview(false);
		}
	}

	return {
		jobId,
		workerId,
		profile,
		canReview,
		// Loading until there is an answer, which also covers the wait for the
		// session: opened cold, "unavailable" would otherwise show first.
		isLoading: data === undefined && !isError,
		hasFailed: isError,
		isRefreshing,
		handleRefresh,
		/** Re-reads the profile without the pull-to-refresh spinner. */
		refetchProfile: fetchProfile,
		action,
		handleApprove: () => handleAction("approve"),
		handleReject: () => handleAction("reject"),
		handleMessage,
		handleSeeAllReviews,
		myReview,
		isReviewOpen,
		openReview,
		closeReview: () => setIsReviewOpen(false),
		isSubmittingReview,
		handleSubmitReview,
		showVerifyConfirm,
		closeVerifyConfirm: () => setShowVerifyConfirm(false),
	};
}
