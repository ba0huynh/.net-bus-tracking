import { api } from "../client";
import type { IsoDate, Timetable } from "../types";

/** Scheduling — the public timetable. */
export const schedulingApi = {
	/** Published schedule for one service date. */
	getTimetable: (routeId: number, serviceDate: IsoDate) =>
		api.get<Timetable>(`/api/v1/routes/${routeId}/timetable`, { serviceDate }),
};
