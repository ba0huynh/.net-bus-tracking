import * as z from "zod";
import { SupportedLanguages } from "@/i18n";
import {
	GenderTypes,
	IdSubmissionStatusTypes,
	IdVerificationStatusTypes,
} from "../common/types/entity.type";

export const UserSchema = z.object({
	id: z.string(),
	name: z.string(),
	/**
	 * Nullable defensively. The server resolves a missing avatar to the default
	 * url, but this schema sits under whole screens — one user with a null image
	 * used to fail the parse for an entire job feed, and `ui/image` falls back to
	 * the default for a null source anyway.
	 */
	image: z.string().nullable(),
	username: z.string(),
	displayUsername: z.string(),
	/**
	 * An unrecognised value degrades to `unverified` rather than throwing, so a
	 * status added server-side cannot break an old build. `parseData` only
	 * validates in development though, so never rely on this in a comparison:
	 * test for `Verified` and let everything else fall through.
	 */
	idVerificationStatus: z
		.enum(IdVerificationStatusTypes)
		.catch(IdVerificationStatusTypes.Unverified),
	/**
	 * Whether this person is verified. Separate from `idVerificationStatus`,
	 * which is where their latest submission stands: a verified person sending
	 * new photos is `pending` there and still verified here. Optional so a
	 * server without it still parses — read it through `isUserIdVerified`.
	 */
	isIdVerified: z.boolean().optional(),
	/**
	 * Where the latest submission stands. Optional so a server without it still
	 * parses; an unrecognised value reads as absent rather than failing.
	 */
	idSubmissionStatus: z
		.enum(IdSubmissionStatusTypes)
		.optional()
		.catch(undefined),
	language: z.enum(SupportedLanguages),
	birthDate: z.string().nullable(),
	gender: z.enum(GenderTypes).nullable(),
	defaultBankAccountId: z.string().nullable(),
	deletedAt: z.string().nullable(),
	allowDirectMessages: z.boolean(),
	/**
	 * Whether this account takes part in voice calls, in either direction.
	 *
	 * Separate from `allowDirectMessages`: a call rings the phone, which is a
	 * much bigger interruption than a message answered whenever.
	 *
	 * Defaulted rather than required so a server that predates the field reads as
	 * "calls allowed" instead of failing every session parse.
	 */
	allowCalls: z.boolean().catch(true),
	/**
	 * Dismiss a job or shift from search automatically when the worker comes off
	 * it — see `docs/auto-hide-on-exit.md`. Off by default, and only ever sets a
	 * hide: switching it back off restores nothing.
	 *
	 * Defaulted rather than required so a server that predates the field reads
	 * as "off" instead of failing every session parse.
	 */
	autoHideOnExit: z.boolean().catch(false),
	/**
	 * Mark this employer's shifts finished automatically once they end — done
	 * hourly by the server. Off by default; defaulted for the same reason as
	 * the settings above.
	 */
	autoFinishShifts: z.boolean().catch(false),
	credits: z.number(),
	/**
	 * Identifies this user in a top-up transfer's content ("JOBFLING 100001").
	 * Null from a server that predates it — top-up then stays hidden rather than
	 * asking for a transfer the webhook could not match to anyone.
	 */
	topupCode: z.number().nullish().catch(null),
	/**
	 * When this person accepted the seller commitment ("Cam kết của người đăng
	 * tin") — required before posting a job. `null`: not yet, show the warning
	 * before creating a job. Absent (`undefined`): a server that predates it,
	 * so nothing is blocked. Read through `needsSellerTerms`.
	 */
	sellerTermsAcceptedAt: z.string().nullish(),
});
