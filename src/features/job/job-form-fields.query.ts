import { useQuery } from "@tanstack/react-query";
import { jobFormFieldKeys, readJobFormFields } from "./job-form-fields.keys";

/**
 * A job's application form, for the employer's editor. `enabled` is the
 * caller's — a job that does not exist yet has no form to read.
 *
 * Not re-read on coming back to the app: the editor compares what is typed
 * against this list, and one that changed under it would turn into unsaved
 * changes the employer never made.
 */
export function useJobFormFields(jobId: string, enabled = true) {
	return useQuery({
		queryKey: jobFormFieldKeys.job(jobId),
		queryFn: () => readJobFormFields(jobId),
		enabled: enabled && !!jobId,
		refetchOnWindowFocus: false,
	});
}
