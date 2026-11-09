import type { VisibilityType } from "@/common/types/entity.type";
import type { RecurrenceRule } from "@/common/types/recurence.type";
import type { CategoryType } from "@/entities/category.entity";

/**
 * The AI job assistant: an employer drops in whatever they have — a pasted
 * Zalo/Facebook post, photos of a schedule, a PDF — and gets back a draft job
 * with its shifts to check before anything is created.
 *
 * The draft has every section of the job form (title and details, visibility,
 * places, pictures, categories, application settings) and every field of a
 * shift, so the review screen can edit all of it before posting. The AI fills
 * what it can read from the post; the rest starts at the form's own defaults.
 * Posting a reviewed draft goes through the existing place, job and shift
 * endpoints rather than adding a second way to create jobs.
 */

/** One file the employer added. Nothing is uploaded until they analyze. */
export type JobAiAttachment = {
	/** Local id, so the draft can point back at the pictures it used. */
	id: string;
	kind: "image" | "pdf";
	/** A local file until uploaded. */
	uri: string;
	name?: string;
	mimeType?: string | null;
};

export type JobAiInput = {
	text: string;
	attachments: JobAiAttachment[];
};

/** A place the draft found. Matched to a saved place when it can be. */
export type JobAiDraftPlace = {
	/** Local id, so shifts can name the places they are at. */
	id: string;
	name: string | null;
	address: string;
	/** Set when this is one of the employer's saved places; otherwise it is new. */
	placeId?: string | null;
	/**
	 * Where a new place is, found from its address. Null when it could not be
	 * found — such a place cannot be saved, so it is left out.
	 */
	location?: { latitude: number; longitude: number } | null;
};

/** `RecurrenceRule` as it travels: `end.until` is an ISO string, "" when unused. */
export type JobAiRecurrenceRule = Omit<RecurrenceRule, "end"> & {
	end: { type: RecurrenceRule["end"]["type"]; count: number; until: string };
};

export type JobAiDraftShift = {
	id: string;
	/** Local calendar day, `YYYY-MM-DD`. */
	date: string;
	/** `HH:mm`. An end before the start runs past midnight. */
	startTime: string;
	endTime: string;
	paymentAmount: number | null;
	/** Above `paymentAmount` for a range, as on a normal shift. */
	maxPaymentAmount: number | null;
	/** Null is "no limit", as on a normal shift. */
	numberOfWorkers: number | null;
	notes: string | null;
	/** Draft place ids. Empty means every place of the job. */
	placeIds: string[];
	/**
	 * How the shift repeats, in the shift endpoint's own rule shape — "T6, T7,
	 * CN hàng tuần" is one shift per time slot repeating weekly on those days,
	 * not a list of dates. Null for a one-off shift.
	 */
	recurrenceRule: JobAiRecurrenceRule | null;
	/** Workers need approval to join, as the shift form's own switch. */
	approvalRequired: boolean;
	/**
	 * Needs someone right away ("gấp"): the shift starts half an hour from the
	 * analysis and stays in the job search once started, as the shift form's
	 * own "Ca gấp" switch.
	 */
	isUrgent: boolean;
};

/** The job form's "Cấu hình ứng tuyển" switches. */
export type JobAiSettings = {
	allowApplication: boolean;
	approvalRequired: boolean;
	requiresIdentityVerification: boolean;
	requiresIdVisibilityConsent: boolean;
	requiresCheckIn: boolean;
};

export type JobAiDraft = {
	title: string;
	/** Plain text; turned into the job's HTML description when posted. */
	description: string;
	contactNumber: string | null;
	visibility: VisibilityType;
	places: JobAiDraftPlace[];
	/** Attachments to use as the job's pictures, in order. */
	imageAttachmentIds: string[];
	categories: CategoryType[];
	settings: JobAiSettings;
	shifts: JobAiDraftShift[];
	/**
	 * What the assistant was unsure of or could not find — shown above the draft
	 * so the employer checks it rather than trusting a guess.
	 */
	warnings: string[];
};

/** The job form's own defaults for what a post cannot tell. */
export const DEFAULT_JOB_AI_SETTINGS: JobAiSettings = {
	allowApplication: true,
	approvalRequired: true,
	requiresIdentityVerification: false,
	requiresIdVisibilityConsent: false,
	requiresCheckIn: false,
};

export const JOB_AI_LIMITS = {
	textLength: 5000,
} as const;
