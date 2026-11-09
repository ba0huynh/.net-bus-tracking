import type { JobAlertType } from "@/entities/job_alert.entity";

type UpsertPayload = {
	token: string;
} & Pick<JobAlertType, "location" | "radius"> &
	Partial<
		Pick<
			JobAlertType,
			"alwaysAvailable" | "minimumPaymentAmount" | "minimumPaymentHourly"
		>
	>;

type DeletePayload = {
	token: string;
};
type UpsertCategoryPayload = {
	token: string;
	ids: string[];
};
type GetPayload = {
	token: string;
};
type GetNeedConfigureCheckPayload = {
	token: string;
};
type JobAlertApiTypes = {
	upsertCategory: {
		payload: UpsertCategoryPayload;
	};
	upsert: {
		payload: UpsertPayload;
	};
	delete: {
		payload: DeletePayload;
	};
	get: {
		payload: GetPayload;
	};
	getNeedConfigureCheck: {
		payload: GetNeedConfigureCheckPayload;
	};
};
export default JobAlertApiTypes;
