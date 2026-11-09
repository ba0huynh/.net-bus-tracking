import type { transformedFilter } from "@/features/job-search/search-job.store";

type EmployerPayload = {
	token?: string;
};
type WorkerPayload = {
	token?: string;
	search: ReturnType<typeof transformedFilter>;
};
type InitApiTypes = {
	employer: {
		payload: EmployerPayload;
	};
	worker: {
		payload: WorkerPayload;
	};
};
export default InitApiTypes;
