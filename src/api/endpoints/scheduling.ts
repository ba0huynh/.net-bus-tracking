import { api } from "../client";
import type {
	CreateCalendarRequest,
	CreateTripPlanRequest,
	GenerateTripsRequest,
	GenerateTripsResult,
	IsoDate,
	Paged,
	ReplaceStopTimesRequest,
	SearchParams,
	ServiceCalendar,
	Timetable,
	TripPlan,
	UpdateCalendarRequest,
	UpdateTripPlanRequest,
} from "../types";

/** Scheduling — timetables, service calendars, trip plans. */
export const schedulingApi = {
	/** Public: published schedule for one service date. */
	getTimetable: (routeId: number, serviceDate: IsoDate) =>
		api.get<Timetable>(`/api/v1/routes/${routeId}/timetable`, { serviceDate }),

	// Admin: schedule.manage
	listCalendars: (params: SearchParams) =>
		api.get<Paged<ServiceCalendar>>("/api/v1/admin/calendars", params),
	getCalendar: (id: number) =>
		api.get<ServiceCalendar>(`/api/v1/admin/calendars/${id}`),
	createCalendar: (body: CreateCalendarRequest) =>
		api.post<ServiceCalendar>("/api/v1/admin/calendars", body),
	updateCalendar: (id: number, body: UpdateCalendarRequest) =>
		api.patch<ServiceCalendar>(`/api/v1/admin/calendars/${id}`, body),
	publishCalendar: (id: number, idempotencyKey?: string) =>
		api.post<ServiceCalendar>(
			`/api/v1/admin/calendars/${id}/publish`,
			undefined,
			{ idempotencyKey: idempotencyKey ?? true },
		),

	listTripPlans: (params: SearchParams) =>
		api.get<Paged<TripPlan>>("/api/v1/admin/trip-plans", params),
	getTripPlan: (id: number) =>
		api.get<TripPlan>(`/api/v1/admin/trip-plans/${id}`),
	createTripPlan: (body: CreateTripPlanRequest) =>
		api.post<TripPlan>("/api/v1/admin/trip-plans", body),
	updateTripPlan: (id: number, body: UpdateTripPlanRequest) =>
		api.patch<TripPlan>(`/api/v1/admin/trip-plans/${id}`, body),
	/** Replaces every stop time; seconds from the start of the service day. */
	replaceStopTimes: (id: number, body: ReplaceStopTimesRequest) =>
		api.put<TripPlan>(`/api/v1/admin/trip-plans/${id}/stop-times`, body),
	publishTripPlan: (id: number, idempotencyKey?: string) =>
		api.post<TripPlan>(`/api/v1/admin/trip-plans/${id}/publish`, undefined, {
			idempotencyKey: idempotencyKey ?? true,
		}),

	/** Creates the day's trips; calling again does not duplicate them. */
	generateTrips: (body: GenerateTripsRequest, idempotencyKey?: string) =>
		api.post<GenerateTripsResult>("/api/v1/admin/trips/generate", body, {
			idempotencyKey: idempotencyKey ?? true,
		}),
};
