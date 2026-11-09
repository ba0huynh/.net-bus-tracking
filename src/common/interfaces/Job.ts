import type { JobFieldType } from "@/common/types/job-field.type";

export type FormFields = {
	name: string;
	required: boolean;
	order: number;
	id: string;
	jobId: string;
	workerFieldId: string | null;
	/** What the applicant answers with. Absent on older payloads — treat as text. */
	type?: JobFieldType;
};
