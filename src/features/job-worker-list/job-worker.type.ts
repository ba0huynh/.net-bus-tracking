import z from "zod";
import { Bank, BankAccount } from "@/common/schemas/Bank";
import { JobUserSchema } from "@/entities/job_user.entity";
import { JobWorkerFieldSchema } from "@/entities/job_worker_field.entity";
import { JobWorkerFieldValueSchema } from "@/entities/job_worker_field_value.entity";
import { JobWorkerFormFieldValueSchema } from "@/entities/job_worker_form_field_value.entity";
import { UserSchema } from "@/entities/user.entity";
import { WorkerGroupSchema } from "@/entities/worker_group.entity";

const JobWorkerDetailSchema = z.object({
	...JobUserSchema.pick({ consentedToIdVisibility: true }).shape,
	groupIds: z.array(WorkerGroupSchema.shape.id),
	fields: z.array(
		JobWorkerFieldSchema.pick({ id: true, name: true }).extend({
			...JobWorkerFieldValueSchema.pick({ value: true }).shape,
		}),
	),
	bankAccount: Bank.pick({ name: true, shortName: true, logo: true })
		.extend({
			...BankAccount.pick({ number: true }).shape,
		})
		.nullable(),
	form: z.array(
		JobWorkerFormFieldValueSchema.pick({ value: true, name: true }),
	),
});

export const JobWorkerSchema = JobUserSchema.pick({
	status: true,
	jobId: true,
}).extend({
	...UserSchema.pick({ name: true, id: true, image: true, username: true })
		.shape,
	detail: JobWorkerDetailSchema.optional(),
});
export type JobWorkerType = z.infer<typeof JobWorkerSchema>;
export type JobWorkerDetailType = z.infer<typeof JobWorkerDetailSchema>;
