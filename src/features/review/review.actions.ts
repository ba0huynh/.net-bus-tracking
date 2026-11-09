import ReviewApi from "./api/review.api";
import { putReviewInLists } from "./review.keys";

/**
 * Leaves a review, or edits the one already left — the server keeps one per
 * (reviewer, reviewee) pair.
 *
 * The cached lists it belongs to are changed with it, so every screen showing
 * them — the review page, a profile's highlight — has it without reading
 * again. Throws when the server refuses; its message is already a toast.
 */
export async function postReview(
	token: string,
	review: { revieweeId: string; rating: number; comment?: string },
) {
	const saved = await ReviewApi.upsert({ token, ...review });
	putReviewInLists(saved);
	return saved;
}
