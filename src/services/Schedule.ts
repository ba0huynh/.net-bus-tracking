import type { Dayjs } from "dayjs";
import env from "@/../env";
import { parseData } from "@/common/functions/parseData";
import { SchedulesSchema } from "@/entities/schedule.entity";
import api from "@/utils/api";
export default class ScheduleServices {
	public static async get({ token }: { token: string }) {
		const res = parseData(
			SchedulesSchema,
			await api.fetchJson(`${env.API_URL}/schedules`, { method: "GET", token }),
		);
		return res;
	}
	public static async delete({
		token,
		scheduleId,
	}: {
		token: string;
		scheduleId: string;
	}) {
		await api.fetch(`${env.API_URL}/schedules/${scheduleId}`, {
			method: "DELETE",
			token,
		});
	}

	public static async put({
		token,
		body,
		scheduleId,
	}: {
		scheduleId: string;
		body: { startTime: Dayjs; endTime: Dayjs };
		token: string;
	}) {
		// fetchJson, not fetch: an edit merges server-side and answers with what it
		// created and deleted — see ScheduleMutationSchema.
		return await api.fetchJson(`${env.API_URL}/schedules/${scheduleId}`, {
			method: "PUT",
			body,
			token,
		});
	}
}
