import type z from "zod";
import { CategorySchema, type CategoryType } from "@/entities/category.entity";
import { JobAlertSchema as JobAlertSchemaEntity } from "@/entities/job_alert.entity";
import type { PartialBy } from "@/services/type.helper";
import type JobAlertApiTypes from "@/views/job-alert/api/job-alert.api.type";

type JobAlertUpsert = JobAlertApiTypes["upsert"]["payload"];
export type JobAlertForm = PartialBy<
	Omit<JobAlertUpsert, "token">,
	"location"
> & { categories: CategoryType[] };

export type JobAlertError = {
	location?: string;
};

export const JobAlertSchema = JobAlertSchemaEntity.omit({
	userId: true,
}).extend({ categories: CategorySchema.array() });
export type JobAlertType = z.infer<typeof JobAlertSchema>;
export type JobAlertFormProps = {
	initialValues: JobAlertForm | null;
};
