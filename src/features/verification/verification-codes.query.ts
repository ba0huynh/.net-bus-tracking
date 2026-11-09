import { useQuery } from "@tanstack/react-query";
import VerificationApi from "./verification.api";

/** Cache keys for the verification codes the user has handed out. */
export const verificationCodeKeys = {
	all: ["verification-codes"] as const,
	list: ["verification-codes", "list"] as const,
};

/**
 * Every code the user has out — live, taken back, or recently expired.
 *
 * Never taken as fresh: a code minted on the verification screen a moment ago
 * has to be here when the page opens, so each visit asks again and shows the
 * last answer meanwhile.
 */
export function useVerificationCodes() {
	return useQuery({
		queryKey: verificationCodeKeys.list,
		queryFn: () => VerificationApi.listCodes(),
		staleTime: 0,
	});
}
