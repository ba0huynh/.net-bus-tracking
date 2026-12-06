import { api } from "../client";
import type {
	ArriveStopRequest,
	Assignment,
	CreateIncidentRequest,
	DateRangeParams,
	DriverShift,
	Incident,
	Paged,
	PageParams,
	PauseTripRequest,
	PublicTrip,
	PublicUpcomingTrip,
	SkipStopRequest,
	StopEvent,
	TripDetail,
	TripSummary,
	TripTransition,
	UpcomingTripsParams,
	VersionedRequest,
} from "../types";

/** Commands the doc marks with Idempotency-Key; a retry passes the same key. */
const idem = (key?: string) => ({ idempotencyKey: key ?? (true as const) });

/** Operations — trips for passengers, drivers and the control room. */
export const operationsApi = {
	/** Public upcoming trips for a route or pattern. */
	getUpcomingTrips: (params: UpcomingTripsParams = {}) =>
		api.get<PublicUpcomingTrip[]>("/api/v1/trips/upcoming", params),
	/** Public projection: no driver contact details. */
	getTrip: (tripId: number) => api.get<PublicTrip>(`/api/v1/trips/${tripId}`),

	// Driver: only trips assigned to the signed-in driver.
	listAssignments: (params: PageParams) =>
		api.get<Paged<Assignment>>("/api/v1/driver/assignments", params),
	listShifts: () => api.get<DriverShift[]>("/api/v1/driver/shifts"),
	acceptShift: (id: number) =>
		api.post<DriverShift>(`/api/v1/driver/shifts/${id}/accept`),
	/** Confirms the assignment; does not start the trip. */
	acceptAssignment: (id: number, key?: string) =>
		api.post<Assignment>(
			`/api/v1/driver/assignments/${id}/accept`,
			undefined,
			idem(key),
		),
	/** 404 when the driver has no current trip. */
	getCurrentTrip: () => api.get<TripDetail>("/api/v1/driver/trips/current"),
	getDriverTrip: (id: number) =>
		api.get<TripDetail>(`/api/v1/driver/trips/${id}`),
	/** Account must be Active and the trip Ready. */
	startTrip: (id: number, body: VersionedRequest, key?: string) =>
		api.post<TripTransition>(
			`/api/v1/driver/trips/${id}/start`,
			body,
			idem(key),
		),
	pauseTrip: (id: number, body: PauseTripRequest, key?: string) =>
		api.post<TripTransition>(
			`/api/v1/driver/trips/${id}/pause`,
			body,
			idem(key),
		),
	resumeTrip: (id: number, body: VersionedRequest, key?: string) =>
		api.post<TripTransition>(
			`/api/v1/driver/trips/${id}/resume`,
			body,
			idem(key),
		),
	completeTrip: (id: number, body: VersionedRequest, key?: string) =>
		api.post<TripTransition>(
			`/api/v1/driver/trips/${id}/complete`,
			body,
			idem(key),
		),
	arriveStop: (id: number, body: ArriveStopRequest, key?: string) =>
		api.post<StopEvent>(
			`/api/v1/driver/trips/${id}/stops/arrive`,
			body,
			idem(key),
		),
	/** Skipping needs a reason. */
	skipStop: (id: number, body: SkipStopRequest, key?: string) =>
		api.post<StopEvent>(
			`/api/v1/driver/trips/${id}/stops/skip`,
			body,
			idem(key),
		),
	listIncidents: (params: PageParams) =>
		api.get<Paged<Incident>>("/api/v1/driver/incidents", params),
	reportIncident: (body: CreateIncidentRequest) =>
		api.post<Incident>("/api/v1/driver/incidents", body),
	tripHistory: (params: PageParams & DateRangeParams) =>
		api.get<Paged<TripSummary>>("/api/v1/driver/trips/history", params),
};
