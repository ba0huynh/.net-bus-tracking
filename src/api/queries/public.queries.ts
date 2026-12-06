import { keepPreviousData, useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { alertsApi } from "../endpoints/alerts";
import { networkApi } from "../endpoints/network";
import { operationsApi } from "../endpoints/operations";
import { passengerApi } from "../endpoints/passenger";
import { schedulingApi } from "../endpoints/scheduling";
import { trackingApi } from "../endpoints/tracking";
import { qk } from "../query-keys";
import type {
	IsoDate,
	JourneySearchParams,
	PageParams,
	StopSearchParams,
	UpcomingTripsParams,
} from "../types";

/**
 * Public reads: no sign-in needed. Network data changes rarely, so it is kept
 * fresh for minutes and saved to the device; live data (vehicles, arrivals)
 * polls as a fallback for when the SignalR hub is not connected.
 */
const NETWORK_STALE = 5 * 60 * 1000;

export function useRoutes(params: PageParams & { q?: string } = {}) {
	const p = { page: 1, pageSize: 100, ...params };
	return useQuery({
		queryKey: qk.routes.list(p),
		queryFn: () => networkApi.listRoutes(p),
		staleTime: NETWORK_STALE,
		placeholderData: keepPreviousData,
		meta: { persist: !params.q },
	});
}

export function useRoute(routeId: number | null | undefined) {
	return useQuery({
		queryKey: qk.routes.detail(routeId ?? 0),
		queryFn: () => networkApi.getRoute(routeId as number),
		enabled: !!routeId,
		staleTime: NETWORK_STALE,
		meta: { persist: true },
	});
}

export function useStops(params: StopSearchParams = {}, enabled = true) {
	const p = { page: 1, pageSize: 100, ...params };
	return useQuery({
		queryKey: qk.stops.list(p),
		queryFn: () => networkApi.listStops(p),
		staleTime: NETWORK_STALE,
		placeholderData: keepPreviousData,
		enabled,
		meta: { persist: !params.q && params.lat === undefined },
	});
}

export function useStop(stopId: number | null | undefined) {
	return useQuery({
		queryKey: qk.stops.detail(stopId ?? 0),
		queryFn: () => networkApi.getStop(stopId as number),
		enabled: !!stopId,
		staleTime: NETWORK_STALE,
		meta: { persist: true },
	});
}

export function useTimetable(routeId: number, serviceDate: IsoDate) {
	return useQuery({
		queryKey: qk.routes.timetable(routeId, serviceDate),
		queryFn: () => schedulingApi.getTimetable(routeId, serviceDate),
		enabled: !!routeId,
		staleTime: NETWORK_STALE,
		meta: { persist: true },
	});
}

/** Live positions on a route. SignalR pushes updates into this same entry. */
export function useRouteVehicles(routeId: number | null | undefined) {
	return useQuery({
		queryKey: qk.routes.vehicles(routeId ?? 0),
		queryFn: () => trackingApi.getRouteVehicles(routeId as number),
		enabled: !!routeId,
		staleTime: 5_000,
		refetchInterval: 15_000,
	});
}

export function useStopArrivals(stopId: number | null | undefined) {
	return useQuery({
		queryKey: qk.stops.arrivals(stopId ?? 0),
		queryFn: () => trackingApi.getStopArrivals(stopId as number),
		enabled: !!stopId,
		staleTime: 10_000,
		refetchInterval: 30_000,
	});
}

export function usePublicTrip(tripId: number | null | undefined) {
	return useQuery({
		queryKey: qk.trips.public(tripId ?? 0),
		queryFn: () => operationsApi.getTrip(tripId as number),
		enabled: !!tripId,
		staleTime: 10_000,
		refetchInterval: 30_000,
	});
}

export function useUpcomingTrips(
	params: UpcomingTripsParams = {},
	enabled = true,
) {
	return useQuery({
		queryKey: qk.trips.upcoming(params),
		queryFn: () => operationsApi.getUpcomingTrips(params),
		enabled,
		staleTime: 15_000,
		refetchInterval: 30_000,
	});
}

export function usePublicAlerts(routeId?: number) {
	const p = { page: 1, pageSize: 50, routeId };
	return useQuery({
		queryKey: qk.alerts.public(p),
		queryFn: () => alertsApi.listPublicAlerts(p),
		staleTime: 60_000,
	});
}

export type JourneyQuery = Omit<JourneySearchParams, "departAtUtc"> & {
	/** Leave in this many minutes from now; 0 = now (the API's default). */
	departIn: number;
};

/**
 * Journey options between two points. The departure time is worked out when
 * the request is sent, so a refetch searches again from "now"; the API asks
 * clients to search again to pick up new ETAs, hence the polling.
 */
export function useJourneys(params: JourneyQuery | null) {
	return useQuery({
		queryKey: qk.journeys(
			params ?? { fromLat: 0, fromLon: 0, toLat: 0, toLon: 0, departIn: 0 },
		),
		queryFn: ({ signal }) => {
			const { departIn, ...rest } = params as JourneyQuery;
			return passengerApi.searchJourneys(
				departIn > 0
					? {
							...rest,
							departAtUtc: dayjs().add(departIn, "minute").toISOString(),
						}
					: rest,
				signal,
			);
		},
		enabled: !!params,
		staleTime: 30_000,
		refetchInterval: 60_000,
	});
}
