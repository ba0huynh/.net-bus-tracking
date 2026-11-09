import { useQuery } from "@tanstack/react-query";
import ReviewApi from "./api/review.api";
import { reviewKeys } from "./review.keys";
import type { ReviewListType } from "./review.type";

/**
 * The reviews about a user, or the ones they wrote — each its own list, so
 * switching tabs and back shows the first at once. Public: no session needed.
 */
export function useReviewList(userId: string, type: ReviewListType) {
	return useQuery({
		queryKey: reviewKeys.list(userId, type),
		queryFn: () => ReviewApi.getList({ userId, type }),
	});
}
