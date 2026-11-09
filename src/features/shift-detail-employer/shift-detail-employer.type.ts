import * as z from "zod";
import { JobUserSchema } from "@/entities/job_user.entity";
import { ShiftSchema } from "@/entities/shift.entity";
import { ShiftUserSchema } from "@/entities/shift_user.entity";
import { SlotSchema } from "@/entities/slot.entity";
import { UserSchema } from "@/entities/user.entity";

export const ShiftWorkerSchema = UserSchema.pick({
	name: true,
	image: true,
	username: true,
	id: true,
}).extend({
	...ShiftUserSchema.pick({
		status: true,
		slotId: true,
		shiftId: true,
	}).shape,
	jobStatus: JobUserSchema.shape.status,
	jobId: JobUserSchema.shape.jobId,
});

export const ShiftDetailEmployerSchema = ShiftSchema.extend({
	slots: z.array(SlotSchema.omit({ shiftId: true })),
	workers: z.array(ShiftWorkerSchema),
	place: z.any().optional(),
	jobPlaces: z.array(z.any()).optional(),
});

export type ShiftWorkerType = z.infer<typeof ShiftWorkerSchema>;

export type ShiftDetailEmployerType = Omit<
	z.infer<typeof ShiftDetailEmployerSchema>,
	"workers"
>;
