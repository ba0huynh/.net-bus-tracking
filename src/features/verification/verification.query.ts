import { useQuery } from "@tanstack/react-query";
import VerificationApi, {
	type IdentityDeletionState,
} from "./verification.api";

/** Cache keys for the signed-in user's own verification data. */
export const verificationKeys = {
	all: ["verification"] as const,
	documents: ["verification", "documents"] as const,
	deletion: ["verification", "deletion"] as const,
};

/**
 * The ID card photos the user submitted — front and back, as short-lived
 * links.
 *
 * Asked for each time it is shown and not kept afterwards: a link read ten
 * minutes ago no longer opens, and a cached one would put a broken image on
 * screen while the new one loads.
 */
export function useSubmittedDocuments() {
	return useQuery({
		queryKey: verificationKeys.documents,
		queryFn: async () => {
			const res = await VerificationApi.getDocuments();
			return {
				front: res.front ?? null,
				back: res.back ?? null,
				// Absent from servers that only sent one set.
				approved: res.approved,
				pending: res.pending,
			};
		},
		staleTime: 0,
		gcTime: 0,
	});
}

/**
 * The user's pending request to delete their identity data, if any, and how
 * many upcoming shifts stand in its way.
 */
export function useIdentityDeletion() {
	return useQuery({
		queryKey: verificationKeys.deletion,
		queryFn: async (): Promise<IdentityDeletionState> => {
			const res = await VerificationApi.getDeletion();
			// A refusal answers with a `{ message }` envelope, which is not a state.
			if (!res || !("request" in res))
				throw new Error("deletion state unavailable");
			return res;
		},
		staleTime: 0,
	});
}
