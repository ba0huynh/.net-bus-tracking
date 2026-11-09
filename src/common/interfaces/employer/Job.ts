import type { JobFieldType } from "@/common/types/job-field.type";

export type WorkerField = {
	name: string;
	id: string;
	jobId: string;
	/** What the worker fills it in with. Absent on older payloads — text. */
	type?: JobFieldType;
};
