import { queryClient } from "@/features/query/query-client";
import type { JobAlertType } from "./job-alert.type";

/**
 * Cache keys for the signed-in worker's job alert — one per user, `null` when
 * they have not set one up.
 *
 * Apart from the hook in `job-alert.query`, which needs the session: init
 * hands over the alert it already read, from outside React.
 */
export const jobAlertKeys = {
	all: ["job-alert"] as const,
	detail: ["job-alert", "detail"] as const,
};

/**
 * Puts an alert already read into the cache — worker init returns it with
 * everything else, so the screen opens without asking again, and a save
 * answers with the alert as it now stands.
 */
export function seedJobAlert(jobAlert: JobAlertType | null) {
	queryClient.setQueryData<JobAlertType | null>(jobAlertKeys.detail, jobAlert);
}
