import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import ReviewApi from "../api/review.api";
import { reviewKeys } from "../review.keys";

/**
 * Whether the signed-in user may review `userId` — only after a shift they
 * worked together has finished, and the server is the one that knows.
 *
 * False until the answer arrives, and on any failure: a missing button is
 * better than one that is refused on submit. `recheckKey` asks again when it
 * changes.
 */
export function useCanReview(userId: string | undefined, recheckKey?: unknown) {
	const {
		token,
		state: { auth },
	} = useAuth();
	const isSelf = !!auth && auth.user.id === userId;
	// Nobody to ask as, nobody to ask about, or asking about oneself.
	const canAsk = !!token && !!userId && !isSelf;

	const { data } = useQuery({
		queryKey: reviewKeys.eligibility(userId, recheckKey),
		queryFn: () => ReviewApi.getEligibility({ token: token!, userId: userId! }),
		enabled: canAsk,
		// The last answer stays up while it is asked again, so the review
		// button does not blink away on every recheck.
		placeholderData: keepPreviousData,
	});

	return canAsk && data === true;
}
