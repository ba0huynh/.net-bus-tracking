import dayjs, { type Dayjs } from "dayjs";
import type * as z from "zod";
import env from "@/../env";
import type { RecurrenceRule } from "@/common/types/recurence.type";
import {
	ScheduleMutationSchema,
	type SchedulesSchema,
} from "@/entities/schedule.entity";
import { queryClient } from "@/features/query/query-client";
import ScheduleServices from "@/services/Schedule";
import api from "@/utils/api";
import type { ScheduleType } from "./schedule.type";

/**
 * Cache keys for the signed-in worker's availability windows.
 *
 * Apart from the hook in `schedule.query`, which needs the session: init hands
 * over the list it already read, and the add/edit sheet changes it, from
 * outside React.
 */
export const scheduleKeys = {
	all: ["schedules"] as const,
	list: ["schedules", "list"] as const,
};

/**
 * The server's rows with their times as dayjs objects — what the calendar and
 * the add/edit sheet work in. Everything in the cache has this shape.
 */
export function convertSchemaSchedules(
	schedules: z.infer<typeof SchedulesSchema>,
): ScheduleType[] {
	return schedules.map((r) => ({
		...r,
		startTime: dayjs(r.startTime),
		endTime: dayjs(r.endTime),
	}));
}

/**
 * Puts a list already read into the cache — worker init returns the schedules
 * with everything else, so the availability screen opens without asking again.
 */
export function seedSchedules(schedules: z.infer<typeof SchedulesSchema>) {
	queryClient.setQueryData<ScheduleType[]>(
		scheduleKeys.list,
		convertSchemaSchedules(schedules),
	);
}

/** The list as last read, or undefined when it has not been. */
export function getSchedules() {
	return queryClient.getQueryData<ScheduleType[]>(scheduleKeys.list);
}

/**
 * Changes the list in place, for what is already known without asking the
 * server. Does nothing before the list has been read.
 */
export function updateSchedules(
	update: (schedules: ScheduleType[]) => ScheduleType[],
) {
	queryClient.setQueryData<ScheduleType[]>(scheduleKeys.list, (schedules) =>
		schedules ? update(schedules) : schedules,
	);
}

/** Re-reads the list — for when what changed is not known here. */
export function refreshSchedules() {
	return queryClient.invalidateQueries({ queryKey: scheduleKeys.all });
}

/**
 * Drops what the server merged away, then puts back what it returned.
 *
 * `created` is applied as an upsert, not an append: an edit updates its row in
 * place, so that row comes back under an id the list already holds and is not
 * in `deletedIds` — appending blindly showed it twice.
 *
 * One write, so the list never renders a state where a row has been removed
 * but its replacement has not arrived.
 */
function applyMutation({
	created,
	deletedIds,
}: z.infer<typeof ScheduleMutationSchema>) {
	// Nothing to patch when the list was never read — the calendar also opens,
	// empty, on a read that failed — so it is read now instead.
	if (!getSchedules()) return refreshSchedules();
	const gone = new Set([...deletedIds, ...created.map((s) => s.id)]);
	updateSchedules((schedules) => [
		...schedules.filter((s) => !gone.has(s.id)),
		...convertSchemaSchedules(created),
	]);
}

/** Adds a window, or a series of them when it repeats. */
export async function addSchedule({
	startTime,
	endTime,
	token,
	recurrenceRule,
}: {
	startTime: Dayjs;
	endTime: Dayjs;
	token: string;
	/**
	 * The same rule shape shifts send. The server still accepts the older
	 * `recurrence` object but marks it deprecated, and only this one comes out
	 * of the shared recurrence form.
	 */
	recurrenceRule?: RecurrenceRule;
}) {
	await applyMutation(
		ScheduleMutationSchema.parse(
			await api.fetchJson(`${env.API_URL}/schedules`, {
				method: "POST",
				body: { startTime, endTime, recurrenceRule },
				token,
			}),
		),
	);
}

/**
 * Moves an existing window. Like `addSchedule` this can merge, so the answer
 * is applied here too rather than patched in by a screen by hand.
 */
export async function moveSchedule({
	scheduleId,
	startTime,
	endTime,
	token,
}: {
	scheduleId: string;
	startTime: Dayjs;
	endTime: Dayjs;
	token: string;
}) {
	await applyMutation(
		ScheduleMutationSchema.parse(
			await ScheduleServices.put({
				scheduleId,
				token,
				body: { startTime, endTime },
			}),
		),
	);
}

/**
 * Removes a window. It leaves the list at once and is put back if the server
 * refuses.
 */
export async function deleteSchedule({
	scheduleId,
	token,
}: {
	scheduleId: string;
	token: string;
}) {
	const scheduleToDelete = getSchedules()?.find((s) => s.id === scheduleId);
	updateSchedules((schedules) => schedules.filter((s) => s.id !== scheduleId));
	try {
		await ScheduleServices.delete({ scheduleId, token });
	} catch {
		if (scheduleToDelete)
			updateSchedules((schedules) => [...schedules, scheduleToDelete]);
	}
}
