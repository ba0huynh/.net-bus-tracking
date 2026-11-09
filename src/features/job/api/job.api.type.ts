import type { ImagePickerAsset } from "expo-image-picker";
import type {
	JobUserStatusType,
	ShiftUserExitType,
	ShiftUserStatusType,
} from "@/common/types/entity.type";
import type { JobType } from "@/entities/job.entity";
import type { ShiftStatus } from "@/features/shift-list-employer/shift-list-employer.type";

type GetDetailWorkerPayload = {
	token?: string | null;
	id: string;
};
type GetDetailEmployerPayload = {
	token: string;
	id: string;
};
type GetListEmployerPayload = {
	token: string;
	organizationId?: string | null;
	/** The deleted jobs still waiting to be purged, instead of the live ones. */
	deleted?: boolean;
};
type DeletePayoad = {
	id: string;
	token: string;
};
type GetPendingWorkersPayload = {
	token: string;
	/** 1–500, server default 100. Caps (job, worker) rows, not jobs. */
	limit?: number;
	/**
	 * `true` returns everyone off the job instead — left, denied or removed.
	 * `total` respects the flag, so a badge built from it says what you expect.
	 */
	hidden?: boolean;
	/** How they went. Ignored unless `hidden`. */
	exit?: ShiftUserExitType;
	jobId?: string;
};
type UpsertPayload = Partial<
	Pick<
		JobType,
		| "title"
		| "description"
		| "placeId"
		| "organizationId"
		| "allowApplication"
		| "approvalRequired"
		| "contactNumber"
		| "visibility"
		| "requiresIdVisibilityConsent"
		| "requiresIdentityVerification"
		| "requiresCheckIn"
		| "id"
	>
> & {
	placeIds?: string[];
};
type ApplyPayload = {
	token: string;
	jobId: string;
	invitedByUserId?: string;
	idVisibilityConsent?: boolean;
	form?: { formId: string; value: string }[];
};
/** Branch on these; show `message` rather than mapping them to your own copy. */
export type ApplyError =
	| "user-not-found"
	| "missing-required-form"
	| "id-consent-required"
	| "identity-verification-required"
	| "was-applied";

/** Either `status` or `error`, never both. */
type ApplyData = {
	status?: JobUserStatusType;
	error?: ApplyError;
};

/**
 * Every outcome, success or failure, is HTTP 200 in this envelope. `message` is
 * already translated for the request's locale and is always present.
 */
type ApplyResponse = {
	message: string;
	data: ApplyData;
};
type LeavePayload = {
	token: string;
	jobId: string;
};
/**
 * The state to end up in, never a toggle: a double tap then lands on the same
 * answer instead of flipping the job back into the feed.
 */
type SetHiddenPayload = {
	token: string;
	jobId: string;
	hidden: boolean;
};
type SetAutoApplyPayload = {
	token: string;
	jobId: string;
	enabled: boolean;
};
type GetShiftsForJobSearchPayload = {
	jobId: string;
	id?: string[] | string;
	latitude?: number;
	longitude?: number;
	radius?: number;
	provinceCode?: string;
	minimumHourlyPayment?: number;
	minimumTotalPayment?: number;
	schedule?: boolean;
	schedules?: string;
};
export type GetWorkerShiftsPayload = {
	jobId: string;
	token?: string;
	limit?: number;
	offset?: number;
	jobPlaceId?: string[];
	minimumHourlyPayment?: number;
	minimumTotalPayment?: number;
	schedule?: boolean;
	schedules?: string;
	latitude?: number;
	longitude?: number;
	radius?: number;
	provinceCode?: string;
};
type GetShiftListForEmployerPayload = {
	token: string;
	jobId: string;
	/** Upcoming, active or past — where the shift sits against the clock. */
	status?: ShiftStatus;
	/**
	 * Where the shift stands in itself: in progress, finished or cancelled.
	 * Left out, cancelled shifts stay hidden.
	 */
	shiftStatus?: string[];
	workerStatus?: ShiftUserStatusType;
	/** ISO range bounds. A shift is kept when it overlaps them at all. */
	jobPlaceId?: string[];
	startTime?: string;
	endTime?: string;
	limit?: number;
	offset?: number;
};
type SearchPayload = {
	token?: string | null;
	employerId?: string | null;
	categories?: string[];
	limits?: number;
	showAllJobs?: boolean;
	followedEmployers?: boolean;
	approved?: boolean;
	q?: string | null;
	schedules?: { startTime: Date; endTime: Date }[];
	loadedIds?: string[];
	schedule?: boolean;
	location?: null | { latitude: number; longitude: number; radius: number };
	minimumTotalPayment?: number | null;
	minimumHourlyPayment?: number | null;
};
type getWorkersPayload = {
	token: string;
	jobId: string;
	// status: JobUserStatusType;
};
type getWorkerDetailPayload = {
	token: string;
	jobId: string;
	workerId: string;
};
type getWorkerProfilePayload = {
	token: string;
	jobId: string;
	/** The worker's user id, not their job_user row. */
	workerId: string;
	/** The shift the profile is opened from; adds how they stand on it. */
	shiftId?: string;
};
type DeleteImagePayload = {
	token: string;
	id: string;
};
type upsertCategoriesPayload = {
	token: string;
	id: string;
	categories: string[];
};
type PostImagePayload = {
	token: string;
	id: string;
	image: ImagePickerAsset;
};
type JobApiTypes = {
	upsertCategories: {
		payload: upsertCategoriesPayload;
	};
	deleteImage: {
		payload: DeleteImagePayload;
	};
	postImage: {
		payload: PostImagePayload;
	};
	upsert: {
		payload: UpsertPayload;
	};
	getDetail: {
		worker: {
			payload: GetDetailWorkerPayload;
		};
		employer: {
			payload: GetDetailEmployerPayload;
		};
	};
	search: {
		payload: SearchPayload;
	};
	getListEmployer: {
		payload: GetListEmployerPayload;
	};
	getPendingWorkers: {
		payload: GetPendingWorkersPayload;
	};
	delete: {
		payload: DeletePayoad;
	};
	restore: {
		payload: DeletePayoad;
	};
	duplicate: {
		payload: DeletePayoad;
	};
	purge: {
		payload: DeletePayoad;
	};
	purgeAll: {
		payload: { token: string; organizationId?: string | null };
	};
	apply: {
		payload: ApplyPayload;
		response: ApplyResponse;
	};
	leave: {
		payload: LeavePayload;
	};
	setHidden: {
		payload: SetHiddenPayload;
	};
	setAutoApply: {
		payload: SetAutoApplyPayload;
	};
	getShiftsForJobSearch: {
		payload: GetShiftsForJobSearchPayload;
	};
	getWorkerShifts: {
		payload: GetWorkerShiftsPayload;
	};
	getWorkers: {
		payload: getWorkersPayload;
	};
	getWorkerDetail: {
		payload: getWorkerDetailPayload;
	};
	getWorkerProfile: {
		payload: getWorkerProfilePayload;
	};
	getShiftListForEmpployer: {
		payload: GetShiftListForEmployerPayload;
	};
};
export default JobApiTypes;
