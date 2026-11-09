import env from "@/../env";
import api from "@/utils/api";

export default class ReportService {
	public static async sendReport({
		text,
		type,
		reportUser,
		jobId,
		token,
	}: {
		text: string;
		type: string;
		reportUser: string;
		/**
		 * The job the report was opened from, when it was. `reportUser` stays the
		 * employer; this tells moderators which posting is meant. Left out of the
		 * body when absent so an older server gets the payload it knows.
		 */
		jobId?: string;
		token: string;
	}) {
		return await api.fetch(`${env.API_URL}/report`, {
			method: "POST",
			body: { text, type, reportUser, ...(jobId ? { jobId } : {}) },
			token,
		});
	}
}
