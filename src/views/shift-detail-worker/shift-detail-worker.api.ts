import API_ROUTES from "@/constants/route";
import api from "@/utils/api";
import type { ShiftDetailWorkerData } from "./shift-detail-worker.type";

async function getShiftDetailWorker({
	shiftId,
	token,
}: {
	shiftId: string;
	token?: string;
}): Promise<ShiftDetailWorkerData> {
	const url = API_ROUTES.shifts.detail(shiftId).worker;
	return await api.fetchJson<ShiftDetailWorkerData>(url, {
		method: "GET",
		requiresAuth: true,
		token,
	});
}

const ShiftDetailWorkerApi = {
	getShiftDetailWorker,
} as const;

export default ShiftDetailWorkerApi;
