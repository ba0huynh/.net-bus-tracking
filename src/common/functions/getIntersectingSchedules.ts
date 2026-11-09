import type { ScheduleType } from "@/features/availability/schedule.type";

export default function getIntersectingSchedules({
	newSchedules,
	schedules,
}: {
	schedules: ScheduleType[];
	newSchedules: ScheduleType[];
}): ScheduleType[] {
	return schedules.filter((s) => {
		const start = s.startTime;
		const end = s.endTime;

		return newSchedules.some(
			(newSchedule) =>
				start.valueOf() <= newSchedule.endTime.valueOf() &&
				end.valueOf() >= newSchedule.startTime.valueOf(),
		);
	});
}
