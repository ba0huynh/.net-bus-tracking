import type {
	AutoApplyStatusType,
	ShiftUserStatusType,
} from "@/common/types/entity.type";

export type ShiftUserReportType = "check_in" | "check_out" | "report";
export type ReportMediaType = "photo" | "video";
export type ShiftPaymentStatusType = "unpaid" | "paid";

export interface ShiftDetailWorkerReport {
	id: string;
	type: ShiftUserReportType;
	message: string | null;
	mediaUrl: string | null;
	mediaType: ReportMediaType | null;
	location: { latitude: number; longitude: number } | null;
	/** Replies in the thread under the report. */
	messageCount?: number;
	createdAt: string;
}

export interface ShiftDetailWorkerShift {
	id: string;
	notes?: string | null;
	startTime: string;
	endTime: string;
	status: string;
	paymentAmount: number | null;
	maxPaymentAmount?: number | null;
	lockTime: string | null;
	numberOfWorkers: number | null;
	approvalRequired: boolean;
	visibility: string;
	requiresCheckIn: boolean;
	jobPlaceId?: string | null;
}

export interface ShiftDetailWorkerPlaceItem {
	id: string;
	name: string;
	address: string;
	location?: { latitude: number; longitude: number } | null;
}

export interface ShiftDetailWorkerJob {
	id: string;
	title: string;
	description: string | null;
	place: ShiftDetailWorkerPlaceItem | ShiftDetailWorkerPlaceItem[] | null;
	places?: ShiftDetailWorkerPlaceItem[];
	employer: {
		id: string;
		name: string;
		image: string | null;
		username?: string | null;
		organizationName?: string | null;
	};
}

export interface ShiftDetailWorkerRelation {
	status: ShiftUserStatusType;
	autoApplyStatus: AutoApplyStatusType | null;
	slot: { id: string; title: string } | null;
	paymentStatus: ShiftPaymentStatusType;
	paymentAmount: number | null;
	checkedInAt: string | null;
	checkedOutAt: string | null;
}

export interface ShiftDetailWorkerBankAccount {
	hasAccount: boolean;
	hasDefaultAccount: boolean;
	defaultAccount: {
		id: string;
		number: string;
		bin?: string;
		name: string;
		shortName: string;
		logo: string | null;
		code: string;
	} | null;
}

export interface ShiftDetailWorkerData {
	shift: ShiftDetailWorkerShift;
	job: ShiftDetailWorkerJob;
	worker: ShiftDetailWorkerRelation | null;
	reports: ShiftDetailWorkerReport[];
	bankAccount?: ShiftDetailWorkerBankAccount;
	place?: ShiftDetailWorkerPlaceItem | null;
	jobPlaces?: ShiftDetailWorkerPlaceItem[];
}
