import { api } from "../client";
import type {
	Paged,
	PageParams,
	RouteDetail,
	RouteSummary,
	Stop,
	StopSearchParams,
} from "../types";

/** TransitNetwork — published routes and stops (public reads). */
export const networkApi = {
	listRoutes: (params: PageParams & { q?: string }) =>
		api.get<Paged<RouteSummary>>("/api/v1/routes", params),
	getRoute: (routeId: number) =>
		api.get<RouteDetail>(`/api/v1/routes/${routeId}`),
	listStops: (params: StopSearchParams) =>
		api.get<Paged<Stop>>("/api/v1/stops", params),
	getStop: (stopId: number) => api.get<Stop>(`/api/v1/stops/${stopId}`),
};
