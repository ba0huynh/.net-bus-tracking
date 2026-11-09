import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import { networkApi } from "@/api/endpoints/network";
import { usePublicTrip, useRoutes } from "@/api/queries/public.queries";
import { qk } from "@/api/query-keys";
import type { RouteDetail, RouteSummary, Stop } from "@/api/types";

/** Route summaries by id, for showing a route badge next to a trip or alert. */
export function useRouteLookup() {
	const { data } = useRoutes();
	return useMemo(() => {
		const map = new Map<number, RouteSummary>();
		for (const r of data?.items ?? []) map.set(r.id, r);
		return map;
	}, [data]);
}

/**
 * Full details (patterns, geometry, stops) of every published route, for
 * drawing the whole network. Each is cached and persisted on its own, so a
 * route opened before shows instantly.
 */
export function useAllRouteDetails(): RouteDetail[] {
	const { data } = useRoutes();
	const ids = data?.items.map((r) => r.id) ?? [];
	const results = useQueries({
		queries: ids.map((id) => ({
			queryKey: qk.routes.detail(id),
			queryFn: () => networkApi.getRoute(id),
			staleTime: 5 * 60 * 1000,
			meta: { persist: true },
		})),
	});
	return results.flatMap((r) => (r.data ? [r.data] : []));
}

/** Stops of a route detail, by id, from all its patterns. */
export function stopsOfRoute(
	route: RouteDetail | undefined,
): Map<number, Stop> {
	const map = new Map<number, Stop>();
	for (const p of route?.patterns ?? []) {
		for (const s of p.stops) if (s.stop) map.set(s.stopId, s.stop);
	}
	return map;
}

/** The public trip and the route it runs on. */
export function useTripWithRoute(tripId: number | null | undefined) {
	const trip = usePublicTrip(tripId);
	const routes = useRouteLookup();
	return { trip, route: trip.data ? routes.get(trip.data.routeId) : undefined };
}
