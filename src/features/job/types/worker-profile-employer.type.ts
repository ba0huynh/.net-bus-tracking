import * as z from "zod";
import {
	GenderTypes,
	JobUserStatusTypes,
	VisibilityTypes,
} from "@/common/types/entity.type";
import {
	JobFieldTypeSchema,
	UploadAnswerSchema,
} from "@/common/types/job-field.type";
import { BankSchema } from "@/entities/bank.entity";
import { SupportedLanguages } from "@/i18n";

/**
 * `GET /jobs/:jobId/workers/:id/profile` — everything an employer may see about
 * one worker on one job. See `docs/worker-profile-employer.md`.
 */

/** Null for someone invited who has not applied yet — not the same as pending. */
const ApplicationStatusSchema = z.enum(JobUserStatusTypes).nullable();

export const WorkerProfileEmployerSchema = z.object({
	worker: z.object({
		id: z.string(),
		name: z.string(),
		username: z.string(),
		/** The cased handle — show this one, not `username`. */
		displayUsername: z.string(),
		/** Always a full URL: the server falls back to a default avatar. */
		image: z.string(),
		isVerified: z.boolean(),
		/** "YYYY-MM-DD", no time. */
		birthDate: z.string().nullable(),
		gender: z.enum(GenderTypes).nullable(),
		language: z.enum(SupportedLanguages),
		/** False means they opted out of DMs — gate the message action on it. */
		allowDirectMessages: z.boolean(),
	}),

	application: z.object({
		status: ApplicationStatusSchema,
		consentedToIdVisibility: z.boolean(),
		invitedByUserId: z.string().nullable(),
		/**
		 * Who approved them onto the job. Only sent for a job in an
		 * organization, and null when nobody did (they joined on their own).
		 */
		approvedBy: z.object({ id: z.string(), name: z.string() }).nullish(),
		isMuted: z.boolean(),
	}),

	/**
	 * How they stand on one shift of this job. Only asked for (and not null)
	 * when the profile was opened from that shift, with `?shiftId=`.
	 */
	shift: z
		.object({
			id: z.string(),
			notes: z.string().nullish(),
			startTime: z.string(),
			endTime: z.string(),
			status: z.enum(["in_progress", "finished", "cancelled"]),
			/** What the shift pays each worker, when it says. */
			amount: z.number().nullable(),
			/** Null when they have no part in the shift. */
			membership: z
				.object({
					status: z.enum(["pending", "approved", "confirmed"]).nullable(),
					/** How they are off the shift; null while they are on it. */
					exit: z.enum(["left", "denied", "kicked"]).nullable(),
					exitAt: z.string().nullable(),
					statusBeforeExit: z
						.enum(["pending", "approved", "confirmed"])
						.nullable(),
					slot: z
						.object({ id: z.string(), title: z.string().nullable() })
						.nullable(),
					/** A leave or swap request waiting for the employer. */
					request: z.enum(["leave", "swap"]).nullable(),
					swapWith: z.object({ id: z.string(), name: z.string() }).nullable(),
					paymentStatus: z.enum(["unpaid", "paid"]),
					paymentAmount: z.number().nullable(),
				})
				.nullable(),
			reports: z
				.array(
					z.object({
						id: z.string(),
						type: z.enum(["check_in", "check_out", "report"]),
						location: z
							.object({
								latitude: z.number(),
								longitude: z.number(),
							})
							.nullable()
							.optional(),
						message: z.string().nullable().optional(),
						mediaUrl: z.string().nullable().optional(),
						mediaType: z.enum(["photo", "video"]).nullable().optional(),
						messageCount: z.number().optional(),
						createdAt: z.string(),
					}),
				)
				.default([])
				.optional(),
		})
		.nullish(),

	/**
	 * Their ID card, front and back, as links that expire after a few minutes.
	 * Null unless they agreed to show it for this job, applied, and are still
	 * on it — or when they have not submitted documents.
	 */
	idCard: z
		.object({ front: z.string(), back: z.string() })
		.nullable()
		.catch(null),

	/** Null when no default bank account is set. Name/logo describe the bank. */
	bankAccount: BankSchema.pick({
		name: true,
		shortName: true,
		logo: true,
		bin: true,
		code: true,
	})
		.extend({ number: z.string() })
		.nullable(),

	reviews: z.object({
		count: z.number(),
		/** Null, not 0, when there are no reviews. */
		average: z.number().nullable(),
		items: z.array(
			z.object({
				rating: z.number(),
				comment: z.string().nullable(),
				reviewer: z.object({
					id: z.string(),
					name: z.string(),
					image: z.string(),
				}),
			}),
		),
	}),

	/** Every job joined, across all employers, newest first. */
	workHistory: z.array(
		z.object({
			id: z.string(),
			title: z.string().nullable(),
			createdAt: z.string(),
			status: ApplicationStatusSchema,
			employerId: z.string(),
			isThisEmployer: z.boolean(),
			/** Confirmed shifts that have already ended — attendance, not applications. */
			shiftsWorked: z.number(),
		}),
	),

	/** Jobs the worker posted themselves; empty for most. */
	postedJobs: z.array(
		z.object({
			id: z.string(),
			title: z.string().nullable(),
			createdAt: z.string(),
			visibility: z.enum(VisibilityTypes),
		}),
	),

	/** Their answers to this job's application form. */
	form: z.array(
		z.object({
			id: z.string(),
			name: z.string(),
			type: JobFieldTypeSchema,
			// Nullable since uploads arrived: an image answer has files and no
			// text, and the column is null for it.
			value: z.string().nullable(),
			...UploadAnswerSchema,
		}),
	),

	/** Every group the employer owns, flagged with membership. */
	groups: z.array(
		z.object({
			id: z.string(),
			name: z.string(),
			isAutoVerified: z.boolean(),
			isMember: z.boolean(),
		}),
	),

	/** Every custom field on the job, including the unanswered ones. */
	fields: z.array(
		z.object({
			id: z.string(),
			name: z.string(),
			type: JobFieldTypeSchema,
			value: z.string().nullable(),
			...UploadAnswerSchema,
		}),
	),
});

export type WorkerProfileEmployerType = z.infer<
	typeof WorkerProfileEmployerSchema
>;
