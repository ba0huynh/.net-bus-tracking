import { api } from "../client";
import type {
	LocationAck,
	LocationSample,
	RouteVehicles,
	StopArrivals,
} from "../types";

/** TrackingETA — live positions and arrival estimates. */
export const trackingApi = {
	/** Public: only vehicles in service, each Live / Stale / Offline. */
	getRouteVehicles: (routeId: number) =>
		api.get<RouteVehicles>(`/api/v1/routes/${routeId}/vehicles`),
	/** Public: ETA may be ScheduledOnly / Unavailable when GPS is unreliable. */
	getStopArrivals: (stopId: number) =>
		api.get<StopArrivals>(`/api/v1/stops/${stopId}/arrivals`),
	/** Driver: rejected when invalid, too old, or `sequence` does not increase. */
	publishLocation: (tripId: number, sample: LocationSample) =>
		api.post<LocationAck>(`/api/v1/driver/trips/${tripId}/locations`, sample),
};
