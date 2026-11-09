import {
	IdSubmissionStatusTypes,
	IdVerificationStatusTypes,
} from "@/common/types/entity.type";

type WithVerification =
	| {
			idVerificationStatus?: string | null;
			idSubmissionStatus?: string | null;
			isIdVerified?: boolean | null;
	  }
	| null
	| undefined;

/**
 * Whether this person is verified — the one question every gate and badge
 * asks.
 *
 * The flag when the server sends it; the combined status otherwise (other
 * people's profiles, and servers from before the flag). That status already
 * reads `verified` for anyone verified, whatever their latest submission is
 * doing, so it answers correctly too.
 */
export function isUserIdVerified(user: WithVerification): boolean {
	if (!user) return false;
	if (typeof user.isIdVerified === "boolean") return user.isIdVerified;
	return user.idVerificationStatus === IdVerificationStatusTypes.Verified;
}

/**
 * A submission is with a reviewer — first photos, or new ones from someone
 * verified. From the submission status when the server sends it: the combined
 * status reads `verified` for a verified person who is waiting.
 */
export function hasPendingSubmission(user: WithVerification): boolean {
	if (!user) return false;
	if (user.idSubmissionStatus)
		return user.idSubmissionStatus === IdSubmissionStatusTypes.Pending;
	return user.idVerificationStatus === IdVerificationStatusTypes.Pending;
}

/** Their latest photos were turned down — worth saying before they try again. */
export function wasSubmissionRejected(user: WithVerification): boolean {
	return user?.idSubmissionStatus === IdSubmissionStatusTypes.Rejected;
}
