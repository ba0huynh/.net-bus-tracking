import { api } from "../client";
import type {
	CreatePatternRequest,
	CreateRouteRequest,
	CreateStopRequest,
	PageParams,
	Paged,
	ReplacePatternStopsRequest,
	RouteDetail,
	RoutePattern,
	RouteSummary,
	SearchParams,
	Stop,
	StopSearchParams,
	UpdatePatternRequest,
	UpdateRouteRequest,
	UpdateStopRequest,
} from "../types";

/** TransitNetwork — routes, stops and route patterns. */
export const networkApi = {
	// Public: published data only.
	listRoutes: (params: PageParams & { q?: string }) =>
		api.get<Paged<RouteSummary>>("/api/v1/routes", params),
	getRoute: (routeId: number) =>
		api.get<RouteDetail>(`/api/v1/routes/${routeId}`),
	listStops: (params: StopSearchParams) =>
		api.get<Paged<Stop>>("/api/v1/stops", params),
	getStop: (stopId: number) => api.get<Stop>(`/api/v1/stops/${stopId}`),

	// Admin: network.manage
	adminListRoutes: (params: SearchParams) =>
		api.get<Paged<RouteSummary>>("/api/v1/admin/routes", params),
	adminGetRoute: (id: number) =>
		api.get<RouteDetail>(`/api/v1/admin/routes/${id}`),
	createRoute: (body: CreateRouteRequest) =>
		api.post<RouteDetail>("/api/v1/admin/routes", body),
	updateRoute: (id: number, body: UpdateRouteRequest) =>
		api.patch<RouteDetail>(`/api/v1/admin/routes/${id}`, body),
	publishRoute: (id: number, idempotencyKey?: string) =>
		api.post<RouteDetail>(`/api/v1/admin/routes/${id}/publish`, undefined, {
			idempotencyKey: idempotencyKey ?? true,
		}),

	adminListStops: (params: SearchParams) =>
		api.get<Paged<Stop>>("/api/v1/admin/stops", params),
	adminGetStop: (id: number) => api.get<Stop>(`/api/v1/admin/stops/${id}`),
	createStop: (body: CreateStopRequest) =>
		api.post<Stop>("/api/v1/admin/stops", body),
	updateStop: (id: number, body: UpdateStopRequest) =>
		api.patch<Stop>(`/api/v1/admin/stops/${id}`, body),

	adminListPatterns: (params: SearchParams) =>
		api.get<Paged<RoutePattern>>("/api/v1/admin/patterns", params),
	adminGetPattern: (id: number) =>
		api.get<RoutePattern>(`/api/v1/admin/patterns/${id}`),
	createPattern: (body: CreatePatternRequest) =>
		api.post<RoutePattern>("/api/v1/admin/patterns", body),
	updatePattern: (id: number, body: UpdatePatternRequest) =>
		api.patch<RoutePattern>(`/api/v1/admin/patterns/${id}`, body),
	/** Replaces the whole stop list, ordered by `sequence`. */
	replacePatternStops: (id: number, body: ReplacePatternStopsRequest) =>
		api.put<RoutePattern>(`/api/v1/admin/patterns/${id}/stops`, body),
	publishPattern: (id: number, idempotencyKey?: string) =>
		api.post<RoutePattern>(`/api/v1/admin/patterns/${id}/publish`, undefined, {
			idempotencyKey: idempotencyKey ?? true,
		}),
};
