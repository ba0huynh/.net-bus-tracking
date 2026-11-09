import * as z from "zod";
import {
	IdVerificationStatusTypes,
	JobUserStatusTypes,
} from "@/common/types/entity.type";

/**
 * `GET /users/:userId/employer` — what a worker wants before applying: is this
 * employer real, what have they posted, and have I worked with them already.
 * See `docs/employer-detail.md`.
 */

export const EmployerProfileSchema = z.object({
	employer: z.object({
		id: z.string(),
		name: z.string(),
		username: z.string(),
		/** The cased handle — show this one. */
		displayUsername: z.string(),
		/** Always a full URL, with a default avatar fallback. */
		image: z.string(),
		/** Only `verified` earns the tick — see `docs/id-verification-status.md`. */
		idVerificationStatus: z
			.enum(IdVerificationStatusTypes)
			.catch(IdVerificationStatusTypes.Unverified),
		allowDirectMessages: z.boolean(),
		/** Non-null means the account is gone: no applying, no messaging. */
		deletedAt: z.string().nullable(),
	}),

	rating: z.object({
		count: z.number(),
		/** Null, not 0, for an unrated employer. Already rounded to 2 decimals. */
		average: z.number().nullable(),
	}),

	/**
	 * Null when signed out — "we do not know", not "no relationship". Never
	 * render an unfollowed state from it.
	 */
	relationship: z
		.object({
			isFollowing: z.boolean(),
			isMuted: z.boolean(),
			/** The viewer blocked the employer; they can undo this. */
			isBlocked: z.boolean(),
			/** The employer blocked the viewer; they cannot. */
			isBlockedBy: z.boolean(),
		})
		.nullable(),

	/** Public jobs only, newest first, capped at 20 — a highlight reel. */
	jobPosts: z.array(
		z.object({
			id: z.string(),
			title: z.string().nullable(),
			description: z.string().nullable(),
			createdAt: z.string(),
			/** Every shift that job has ever had — a size signal. */
			shiftCount: z.number(),
			/** Start of the latest shift; null when the job has none. */
			lastShiftAt: z.string().nullable(),
		}),
	),

	/** Null when signed out, same as `relationship`. */
	myHistory: z
		.object({
			jobsJoined: z.number(),
			/** Confirmed shifts that have already ended — attendance. */
			shiftsWorked: z.number(),
		})
		.nullable(),
});

export const EmployerHistoryJobSchema = z.object({
	id: z.string(),
	title: z.string().nullable(),
	/** Often null: invited, or no status set. Not "pending". */
	status: z.enum(JobUserStatusTypes).nullable(),
	shiftsWorked: z.number(),
});

export const EmployerHistoryPageSchema = z.object({
	jobs: z.array(EmployerHistoryJobSchema),
	hasMore: z.boolean(),
});

export type EmployerProfileType = z.infer<typeof EmployerProfileSchema>;
export type EmployerHistoryJobType = z.infer<typeof EmployerHistoryJobSchema>;
export type EmployerRelationshipType = NonNullable<
	EmployerProfileType["relationship"]
>;
