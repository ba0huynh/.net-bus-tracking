import type { Dayjs } from "dayjs";
import type * as z from "zod";
import { ScheduleSchema } from "@/entities/schedule.entity";

const PickedSchema = ScheduleSchema.pick({ id: true, recurrenceId: true });

// 2. Infer its output type and intersect it
export type ScheduleType = z.output<typeof PickedSchema> & {
	startTime: Dayjs;
	endTime: Dayjs;
};
