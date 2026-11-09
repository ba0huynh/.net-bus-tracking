import { useMutation } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { IdVerificationStatusTypes } from "@/common/types/entity.type";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useCanReview } from "@/features/review/hooks/use-can-review";
import { postReview } from "@/features/review/review.actions";
import { useReviewList } from "@/features/review/review.query";
import {
	averageRating,
	type ReviewListType,
	ReviewListTypes,
} from "@/features/review/review.type";
import { isUserIdVerified } from "@/features/verification/verification-status";

export default function useReviewListView() {
	const { userId } = useLocalSearchParams<{ userId: string }>();
	const {
		state: { auth },
		showAuthModal,
	} = useAuth();
	const isWorkedTogether = useCanReview(userId);
	const [type, setType] = useState<ReviewListType>(ReviewListTypes.Reviewers);
	const [isRefreshing, setIsRefreshing] = useState(false);

	// Each tab is its own list in the query cache: about this user, or written
	// by them.
	const list = useReviewList(userId, type);
	const reviews = list.data ?? [];

	/**
	 * The endpoint returns no count or average, so both are computed here.
	 * `averageRating` answers null for an empty list rather than 0 — an
	 * unreviewed user is not a zero-star one.
	 */
	const average = averageRating(reviews);

	// Its own flag rather than the query's `isRefetching`: that is also true for
	// the re-read on coming back to the app, which should not pull the spinner
	// down by itself.
	async function handleRefresh() {
		setIsRefreshing(true);
		try {
			await list.refetch();
		} finally {
			setIsRefreshing(false);
		}
	}

	/**
	 * Whose page this is, read off a review rather than fetched: on either tab
	 * this user is one side of every row.
	 */
	const subjectName =
		(type === ReviewListTypes.Reviewers
			? reviews[0]?.reviewee.name
			: reviews[0]?.reviewer.name) ?? null;

	// ── Reviewing this user ─────────────────────────────────────────────────

	const [isReviewOpen, setIsReviewOpen] = useState(false);
	const [showVerifyConfirm, setShowVerifyConfirm] = useState(false);
	/**
	 * One review per (reviewer, reviewee) pair, so this is what "edit" opens.
	 * Looked for on the tab about this user only — the one the button is on.
	 */
	const myReview =
		(type === ReviewListTypes.Reviewers
			? reviews.find((review) => review.reviewer.id === auth?.user.id)
			: null) ?? null;

	const submitReview = useMutation({
		// Through the review store: the profile screens still read from it, and
		// it puts the saved review into the lists cached here as well.
		mutationFn: ({
			token,
			...review
		}: {
			token: string;
			revieweeId: string;
			rating: number;
			comment?: string;
		}) => postReview(token, review),
		// On failure the API layer surfaces the server's message, and the sheet
		// is left open so the review is not lost.
		onSuccess: () => setIsReviewOpen(false),
	});

	function openReview() {
		if (!auth) return showAuthModal();
		// The server refuses a review from an unverified account; ask for
		// verification rather than letting the request fail.
		if (!isUserIdVerified(auth.user)) return setShowVerifyConfirm(true);
		setIsReviewOpen(true);
	}

	function handleSubmitReview({
		rating,
		comment,
	}: {
		rating: number;
		comment: string;
	}) {
		if (!auth || submitReview.isPending) return;
		submitReview.mutate({
			token: auth.session.token,
			revieweeId: userId,
			rating,
			comment: comment.trim() || undefined,
		});
	}

	return {
		/** Only people who worked together review each other — the server says. */
		canReview: isWorkedTogether,
		myReview,
		isReviewOpen,
		openReview,
		closeReview: () => setIsReviewOpen(false),
		isSubmittingReview: submitReview.isPending,
		handleSubmitReview,
		showVerifyConfirm,
		closeVerifyConfirm: () => setShowVerifyConfirm(false),
		type,
		setType,
		Types: ReviewListTypes,
		reviews,
		average,
		count: reviews.length,
		subjectName,
		isLoading: list.isLoading,
		isRefreshing,
		handleRefresh,
	};
}
