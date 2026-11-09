import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useAuth } from "@/features/auth/hooks/auth.context";
import EmployerProfileApi from "@/features/employer-profile/api/employer-profile.api";
import {
	employerProfileKeys,
	patchEmployerProfileRelationship,
} from "@/features/employer-profile/employer-profile.keys";
import { useEmployerProfile } from "@/features/employer-profile/employer-profile.query";
import { syncRelationship } from "@/features/profile/relationship.sync";
import { useCanReview } from "@/features/review/hooks/use-can-review";
import { postReview } from "@/features/review/review.actions";
import { useReviewList } from "@/features/review/review.query";
import {
	ReviewListTypes,
	type ReviewType,
} from "@/features/review/review.type";
import { isUserIdVerified } from "@/features/verification/verification-status";

/** One array for "not read yet", so what is worked out from it stays put. */
const NO_REVIEWS: ReviewType[] = [];

/** The flags the viewer can set on the employer; `isBlockedBy` is theirs. */
export type WritableFlag = "isFollowing" | "isMuted" | "isBlocked";

export default function useEmployerProfileView() {
	const { userId } = useLocalSearchParams<{ userId: string }>();
	const {
		state: { auth, isLoading: isPendingAuth },
		showAuthModal,
	} = useAuth();
	const token = auth?.session.token;

	const queryClient = useQueryClient();
	// Waits for auth by itself — see `useEmployerProfile`.
	const detail = useEmployerProfile(userId);
	const profile = detail.data ?? null;
	/** 404 is the only failure the endpoint designs for: no such employer. */
	const notFound = !profile && detail.isError;
	const [isRefreshing, setIsRefreshing] = useState(false);
	/** Which flag is mid-write, so only that button shows as busy. */
	const [pendingFlag, setPendingFlag] = useState<WritableFlag | null>(null);
	const [showBlockConfirm, setShowBlockConfirm] = useState(false);

	/** Re-reads the profile; resolves once it has. */
	const fetchProfile = () =>
		queryClient.invalidateQueries({
			queryKey: employerProfileKeys.detail(userId),
		});

	const isLoading = isPendingAuth || (!profile && !notFound);

	async function handleRefresh() {
		setIsRefreshing(true);
		try {
			await detail.refetch();
		} finally {
			setIsRefreshing(false);
		}
	}

	/** Applies one flag locally, so a rollback can put it straight back. */
	function writeFlag(flag: WritableFlag, value: boolean) {
		patchEmployerProfileRelationship(userId, { [flag]: value });
	}

	/**
	 * The relationship endpoint writes the same flags the profile returns, so
	 * each toggle is applied locally rather than refetching the whole screen.
	 * `isBlockedBy` is the employer's to set and is not writable here.
	 */
	async function toggleFlag(flag: WritableFlag) {
		if (!token) return showAuthModal();
		if (!profile?.relationship || pendingFlag) return;
		const value = !profile.relationship[flag];
		setPendingFlag(flag);
		writeFlag(flag, value);
		try {
			await EmployerProfileApi.setRelationship({
				userId,
				token,
				[flag]: value,
			});
			// The same person is shown elsewhere — their user profile, their
			// jobs, the search results — and those must not keep offering
			// the opposite.
			syncRelationship(userId, { [flag]: value });
		} catch {
			// Put the flag back rather than leaving the button lying.
			writeFlag(flag, !value);
		} finally {
			setPendingFlag(null);
		}
	}

	/** Blocking is worth a confirm; unblocking is not. */
	function handleToggleBlock() {
		if (!token) return showAuthModal();
		if (profile?.relationship?.isBlocked) return toggleFlag("isBlocked");
		setShowBlockConfirm(true);
	}

	async function handleConfirmBlock() {
		setShowBlockConfirm(false);
		await toggleFlag("isBlocked");
	}

	function handleMessage() {
		if (!auth) return showAuthModal();
		router.push(`/chat/join/${userId}`);
	}

	// ── Reviewing the employer ──────────────────────────────────────────────

	// The profile carries the count and average only; the reviews themselves
	// come from the public reviews endpoint, through the same cached list the
	// review page reads — a read that failed is simply tried again next time.
	const reviews =
		useReviewList(userId, ReviewListTypes.Reviewers).data ?? NO_REVIEWS;
	const myReview =
		reviews.find((review) => review.reviewer.id === auth?.user.id) ?? null;

	const [isReviewOpen, setIsReviewOpen] = useState(false);
	const [isSubmittingReview, setIsSubmittingReview] = useState(false);
	const [showVerifyConfirm, setShowVerifyConfirm] = useState(false);

	function openReview() {
		if (!auth) return showAuthModal();
		// The server refuses a review from an unverified account; ask for
		// verification rather than letting the request fail.
		if (!isUserIdVerified(auth.user)) return setShowVerifyConfirm(true);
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
			await postReview(token, {
				revieweeId: userId,
				rating,
				comment: comment.trim() || undefined,
			});
			setIsReviewOpen(false);
			// count and average are computed server-side; refetch rather than
			// re-averaging here.
			await fetchProfile();
		} catch {
			// The API layer surfaces the server's message; leave the sheet open
			// so the review is not lost.
		} finally {
			setIsSubmittingReview(false);
		}
	}

	function handleOpenJob(jobId: string) {
		router.push(`/job/${jobId}`);
	}

	/**
	 * The profile shows a highlight of the reviews about this employer; the
	 * page has the full list and what they have written about others.
	 */
	function handleSeeAllReviews() {
		router.push(`/reviews/${userId}`);
	}

	function handleSeeAllJobs() {
		router.push(`/employers/${userId}/jobs`);
	}

	const employer = profile?.employer;
	const isWorkedTogether = useCanReview(userId);
	const isDeleted = !!employer?.deletedAt;
	const isBlockedBy = profile?.relationship?.isBlockedBy ?? false;
	const isBlocked = profile?.relationship?.isBlocked ?? false;
	// A gone account, one that blocked the viewer, or one the viewer blocked
	// cannot be written to. Only the last of those is theirs to undo.
	const canMessage =
		!!employer?.allowDirectMessages && !isDeleted && !isBlockedBy && !isBlocked;

	return {
		profile,
		isLoading,
		notFound,
		isRefreshing,
		handleRefresh,
		/** Null while signed out: the viewer-specific answers are unknown. */
		isSignedIn: !!auth,
		isOwner: auth?.user.id === userId,
		isDeleted,
		isBlockedBy,
		isBlocked,
		canMessage,
		pendingFlag,
		handleToggleFollow: () => toggleFlag("isFollowing"),
		handleToggleMute: () => toggleFlag("isMuted"),
		handleToggleBlock,
		showBlockConfirm,
		handleConfirmBlock,
		closeBlockConfirm: () => setShowBlockConfirm(false),
		handleMessage,
		handleOpenJob,
		handleSeeAllReviews,
		handleSeeAllJobs,
		reviews,
		myReview,
		/** Only people who worked together review each other — the server says. */
		canReview: isWorkedTogether && !isDeleted && !isBlockedBy,
		isReviewOpen,
		openReview,
		closeReview: () => setIsReviewOpen(false),
		isSubmittingReview,
		handleSubmitReview,
		showVerifyConfirm,
		closeVerifyConfirm: () => setShowVerifyConfirm(false),
	};
}
