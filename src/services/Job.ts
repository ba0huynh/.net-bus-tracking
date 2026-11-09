import * as z from "zod";
import env from "@/../env";
import api from "@/utils/api";
export default class JobService {
	public static async postShare({
		jobId,
		token,
	}: {
		token: string;
		jobId: string;
	}) {
		const JsonSchema = z.string();
		return JsonSchema.parse(
			await api.fetchJson(`${env.API_URL}/jobs/share`, {
				method: "POST",
				body: { jobId },
				token,
			}),
		);
	}
}
