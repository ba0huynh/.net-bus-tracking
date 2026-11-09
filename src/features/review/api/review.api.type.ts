import type { ReviewListType } from "../review.type";

type GetListPayload = {
	userId: string;
	/** Defaults to `reviewers` — what others said about them. */
	type?: ReviewListType;
};

type UpsertPayload = {
	token: string;
	revieweeId: string;
	/** A number 1–5. Sending a string is rejected by the server. */
	rating: number;
	comment?: string | null;
};

type GetEligibilityPayload = {
	token: string;
	userId: string;
};

type ReviewApiTypes = {
	getEligibility: {
		payload: GetEligibilityPayload;
	};
	getList: {
		payload: GetListPayload;
	};
	upsert: {
		payload: UpsertPayload;
	};
};
export default ReviewApiTypes;
