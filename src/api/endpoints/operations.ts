import { api } from "../client";
import type {
	AdminTripsParams,
	ArriveStopRequest,
	Assignment,
	CreateAssignmentRequest,
	CreateIncidentRequest,
	DateRangeParams,
	Incident,
	OperationsSnapshot,
	PageParams,
	Paged,
	PauseTripRequest,
	PublicTrip,
	SkipStopRequest,
	SnapshotParams,
	StopEvent,
	TripCommandRequest,
	TripDetail,
	TripSummary,
	TripTransition,
	VersionedRequest,
} from "../types";

/** Commands the doc marks with Idempotency-Key; a retry passes the same key. */
const idem = (key?: string) => ({ idempotencyKey: key ?? (true as const) });

/** Operations — trips for passengers, drivers and the control room. */
export const operationsApi = {
	/** Public projection: no driver contact details. */
	getTrip: (tripId: number) => api.get<PublicTrip>(`/api/v1/trips/${tripId}`),

	// Driver: only trips assigned to the signed-in driver.
	listAssignments: (params: PageParams) =>
		api.get<Paged<Assignment>>("/api/v1/driver/assignments", params),
	/** Confirms the assignment; does not start the trip. */
	acceptAssignment: (id: number, key?: string) =>
		api.post<Assignment>(
			`/api/v1/driver/assignments/${id}/accept`,
			undefined,
			idem(key),
		),
	/** 404 when the driver has no current trip. */
	getCurrentTrip: () => api.get<TripDetail>("/api/v1/driver/trips/current"),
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

	// Admin
	adminListTrips: (params: AdminTripsParams) =>
		api.get<Paged<TripSummary>>("/api/v1/admin/trips", params),
	adminGetTrip: (id: number) =>
		api.get<TripDetail>(`/api/v1/admin/trips/${id}`),
	/** Refused (409) when the driver or vehicle is busy in that window. */
	assignTrip: (id: number, body: CreateAssignmentRequest, key?: string) =>
		api.post<Assignment>(
			`/api/v1/admin/trips/${id}/assignments`,
			body,
			idem(key),
		),
	unassignTrip: (id: number) =>
		api.delete(`/api/v1/admin/trips/${id}/assignments`),
	/** Override (e.g. Cancel): reason and expectedVersion required, audited. */
	sendTripCommand: (id: number, body: TripCommandRequest, key?: string) =>
		api.post<TripTransition>(
			`/api/v1/admin/trips/${id}/commands`,
			body,
			idem(key),
		),
	getOperationsSnapshot: (params: SnapshotParams) =>
		api.get<OperationsSnapshot>("/api/v1/admin/operations/snapshot", params),
};
