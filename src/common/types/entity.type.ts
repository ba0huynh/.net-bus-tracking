type ValueOf<T> = T[keyof T];

export const GenderTypes = {
	MALE: "male",
	FEMALE: "female",
} as const;

export type GenderType = ValueOf<typeof GenderTypes>;

/**
 * Where an account stands with identity verification — replaces the old
 * `idVerified` boolean. See `docs/id-verification-status.md`.
 *
 * `Verified` is the only value that unlocks anything: documents submitted are
 * not documents approved, so `Pending` gates exactly like `Unverified` and
 * only the wording differs.
 *
 * There is no rejected value. A turned-down user returns to `Unverified` and
 * learns the outcome from a notification, so "never tried" and "was refused"
 * are indistinguishable here by design.
 */
export const IdVerificationStatusTypes = {
	Unverified: "unverified",
	/** Documents are with a reviewer — nothing for the user to do. */
	Pending: "pending",
	Verified: "verified",
} as const;
export type IdVerificationStatusType = ValueOf<
	typeof IdVerificationStatusTypes
>;
/**
 * Where the user's latest identity submission stands — about the submission,
 * not about whether they are verified (`isIdVerified`).
 */
export const IdSubmissionStatusTypes = {
	None: "none",
	Pending: "pending",
	Approved: "approved",
	/** The latest photos were turned down; they may send new ones. */
	Rejected: "rejected",
} as const;
export type IdSubmissionStatusType = ValueOf<typeof IdSubmissionStatusTypes>;
export const VisibilityTypes = {
	Public: "public",
	Staff: "staff",
} as const;
export type VisibilityType = ValueOf<typeof VisibilityTypes>;

/**
 * Where a worker stands *while they are on* the job. An exit is not a status:
 * it is a `left_at` / `denied_at` / `kick_at` timestamp on the same row, and
 * `status` goes back to null. See `docs/worker-status-migration.md`.
 */
export const JobUserStatusTypes = {
	Pending: "pending",
	Joined: "joined",
} as const;
export type JobUserStatusType = ValueOf<typeof JobUserStatusTypes>;

/** Likewise: only the states of someone currently on the shift. */
export const ShiftUserStatusTypes = {
	Pending: "pending",
	Approved: "approved",
	Confirmed: "confirmed",
} as const;
export type ShiftUserStatusType = ValueOf<typeof ShiftUserStatusTypes>;

/**
 * Whether auto-apply made a shift application, and whether the worker has
 * acknowledged it. Null means they applied themselves. While `pending` the
 * server reminds them every 30 minutes; `approved` stops it.
 */
export const AutoApplyStatusTypes = {
	Pending: "pending",
	Approved: "approved",
} as const;
export type AutoApplyStatusType = ValueOf<typeof AutoApplyStatusTypes>;

/**
 * How a worker came to be off a shift. Only the shift roster reports it —
 * every other list simply hides them.
 *
 * The three are not interchangeable: `left` is the worker's own decision,
 * `denied` and `kicked` are the employer's, so they must be worded apart.
 */
export const ShiftUserExitTypes = {
	Left: "left",
	/** The employer turned the application down. */
	Denied: "denied",
	/** The employer removed someone who was already on. */
	Kicked: "kicked",
} as const;
export type ShiftUserExitType = ValueOf<typeof ShiftUserExitTypes>;

export const ChatTypes = {
	Private: "private",
	Group: "group",
	/** The conversation behind a support ticket. No calls. */
	Support: "support",
} as const;
export type ChatType = ValueOf<typeof ChatTypes>;

export const ChatUserRoleTypes = {
	Member: "member",
	Owner: "owner",
	Admin: "admin",
} as const;
export type ChatUserRoleType = ValueOf<typeof ChatUserRoleTypes>;
export const MessageTypes = {
	Text: "text",
	Image: "image",
	/** Body is the clip's URL once sent; a local file uri while it uploads. */
	Video: "video",
	Calling: "calling",
} as const;

export type MessageType = ValueOf<typeof MessageTypes>;
