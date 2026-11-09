import { queryClient } from "@/features/query/query-client";
import {
	type ReviewListType,
	ReviewListTypes,
	type ReviewType,
} from "./review.type";

/**
 * Cache keys for reviews. `all` is the prefix of the rest.
 *
 * Apart from the hooks in `review.query`: posting a review changes the lists
 * from a plain function, outside React.
 */
export const reviewKeys = {
	all: ["reviews"] as const,
	/** About `userId` (`reviewers`), or written by them (`reviewees`). */
	list: (userId: string, type: ReviewListType) =>
		["reviews", "list", userId, type] as const,
	/** `recheckKey` is part of the key, so a new one asks the server again. */
	eligibility: (userId: string | undefined, recheckKey?: unknown) =>
		["reviews", "eligibility", userId ?? null, recheckKey ?? null] as const,
};

/**
 * Puts a review just left or edited into the two lists it belongs to — the
 * ones about its reviewee and the ones written by its reviewer.
 *
 * The server upserts on the (reviewer, reviewee) pair, so an edit replaces the
 * cached review rather than adding a second one for the pair. Does nothing to
 * a list that has not been read: the first read will bring the truth.
 */
export function putReviewInLists(review: ReviewType) {
	const put = (reviews: ReviewType[] | undefined) =>
		reviews && [
			...reviews.filter(
				(other) =>
					other.reviewer.id !== review.reviewer.id ||
					other.reviewee.id !== review.reviewee.id,
			),
			review,
		];
	queryClient.setQueryData<ReviewType[]>(
		reviewKeys.list(review.reviewee.id, ReviewListTypes.Reviewers),
		put,
	);
	queryClient.setQueryData<ReviewType[]>(
		reviewKeys.list(review.reviewer.id, ReviewListTypes.Reviewees),
		put,
	);
}
