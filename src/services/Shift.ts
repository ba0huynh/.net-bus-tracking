import env from "@/../env";
import api from "@/utils/api";
export default class ShiftService {
	public static async leave({
		token,
		shiftId,
	}: {
		token: string;
		shiftId: string;
	}) {
		return await api.fetchJson<"delete">(
			`${env.API_URL}/shifts/${shiftId}/apply`,
			{
				method: "DELETE",
				token,
			},
		);
	}
}
