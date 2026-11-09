import * as z from "zod";
import { AuthSchema } from "@/common/schemas/auth.schema";
import { CategorySchema } from "@/entities/category.entity";
import { ScheduleSchema } from "@/entities/schedule.entity";
import { OrgSchema } from "@/hooks/stores/employer/Organization";
import { JobAlertSchema } from "@/views/job-alert/job-alert.type";
import { CreditTopupSchema } from "../credit-topup/credit-topup.store";
import { JobItemEmployerSchema } from "../job/types/job-list-employer.type";
import { JobSearchSchema } from "../job-search/search.type";
import type { FilterType } from "../job-search/search-job.store";

const base = z.object({
	categories: z.array(CategorySchema),
	app: z
		.object({ version: z.string(), android: z.string(), ios: z.string() })
		.nullish(),
	/**
	 * The hosted web build of the app, from the `web_app_url` business setting.
	 * Null when unset; `.catch` so an older server without it still inits.
	 */
	webAppUrl: z.string().nullish().catch(null),
	/** The public website, from the `website_url` business setting. */
	websiteUrl: z.string().nullish().catch(null),
	/** The page listing both stores, from the `app_download_url` business setting. */
	appDownloadUrl: z.string().nullish().catch(null),
	/** Support contact, from the `support_email` / `support_hotline` settings. */
	supportEmail: z.string().nullish().catch(null),
	supportHotline: z.string().nullish().catch(null),
	/** How close to its start a shift may be marked urgent, in hours. */
	urgentShiftWindowHours: z.number().nullish().catch(null),
	/**
	 * The pictures for an account and a group chat with none, uploaded by the
	 * admin. The app has no defaults of its own.
	 */
	defaultImages: z
		.object({ avatar: z.string(), groupAvatar: z.string() })
		.nullish()
		.catch(null),
	/**
	 * When the web build suggests installing the app, and where to send people.
	 * Null when the `web_app_download_prompt_delay` setting is off.
	 */
	downloadPrompt: z
		.object({ delaySeconds: z.number(), ios: z.string(), android: z.string() })
		.nullish()
		.catch(null),
	/**
	 * The account to transfer to when topping up credits. Null when it is not
	 * set up; `.catch` so an older server without it still inits.
	 */
	creditTopup: CreditTopupSchema.nullish().catch(null),
});
const init = base.extend({
	auth: AuthSchema.nullable(),
	jobAlert: JobAlertSchema.nullable(),
	search: z.array(JobSearchSchema),
	schedules: z.array(ScheduleSchema),
	jobAlertNeedConfigure: z.boolean(),
});
const employer = base.extend({
	auth: AuthSchema.nullable(),
	organizations: OrgSchema,
	jobs: JobItemEmployerSchema.array(),
	hasPendingWorkers: z.boolean(),
	/**
	 * The other two queues on the activities screen: shifts that ended without
	 * being marked finished, and workers still owed for finished ones. Both
	 * only say whether there is anything, not how much.
	 *
	 * Defaulted, so a server that predates them reads as "nothing waiting"
	 * instead of failing the whole init.
	 */
	hasDueShifts: z.boolean().catch(false),
	hasPendingPayments: z.boolean().catch(false),
	/**
	 * How many organization invitations are waiting on an answer. Drives the
	 * badge on the organization control — the invitations screen fetches the
	 * invitations themselves.
	 *
	 * `.catch(0)` so an older server that does not send it still inits: no badge
	 * is the right fallback, and a hard parse failure here would take the whole
	 * employer start-up with it.
	 */
	pendingInvitations: z.number().catch(0),
});

const InitSchema = { init, employer } as const;
export type InitType = {
	[K in keyof typeof InitSchema]: z.infer<(typeof InitSchema)[K]>;
};

export default InitSchema;

export interface InitContextValue {
	wasInit: {
		employer: boolean;
		worker: boolean;
		full: boolean;
	};
	handleInitEmployer: ({
		organizationId,
		token,
		redirect,
	}: {
		token?: string;
		organizationId?: string | null;
		redirect?: boolean | undefined;
	}) => Promise<void>;
	handleInitWorker: (
		token?: string | null,
		filterInit?: FilterType | null,
	) => Promise<void>;
	/**
	 * Runs the init for a view, reading the session and saved preferences off
	 * storage. Callers that fire before auth is in memory — the first-run
	 * chooser especially — must use this rather than the two calls above.
	 */
	handleInitForMode: (mode: "worker" | "employer") => Promise<void>;
}
