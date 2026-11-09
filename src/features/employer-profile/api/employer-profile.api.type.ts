import type { EmployerRelationshipType } from "../employer-profile.type";

type GetPayload = {
	/** The employer's user id — a job's `userId`, not a username. */
	userId: string;
	/** Optional: signed out, `relationship` and `myHistory` come back null. */
	token?: string | null;
};

type SetRelationshipPayload = {
	userId: string;
	token: string;
} & Partial<Omit<EmployerRelationshipType, "isBlockedBy">>;

type GetHistoryPayload = {
	userId: string;
	token: string;
	page: number;
};

type EmployerProfileApiTypes = {
	get: {
		payload: GetPayload;
	};
	getHistory: {
		payload: GetHistoryPayload;
	};
	setRelationship: {
		payload: SetRelationshipPayload;
	};
};
export default EmployerProfileApiTypes;
