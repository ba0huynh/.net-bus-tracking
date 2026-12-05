import { api } from "../client";
import type {
	CreateFavoriteRequest,
	Favorite,
	JourneySearchParams,
	JourneySearchResponse,
	Paged,
	PageParams,
	Subscription,
	UpsertSubscriptionRequest,
} from "../types";

/**
 * PassengerExperience — public journey planning, and the signed-in user's
 * favourites and alerts.
 */
export const passengerApi = {
	/** Public; no cookie or CSRF. No result is still 200 with `emptyReason`. */
	searchJourneys: (params: JourneySearchParams, signal?: AbortSignal) =>
		api.get<JourneySearchResponse>("/api/v1/journeys", params, signal),

	listFavorites: (params: PageParams) =>
		api.get<Paged<Favorite>>("/api/v1/me/favorites", params),
	/** Exactly one of routeId / stopId; no duplicates. */
	addFavorite: (body: CreateFavoriteRequest) =>
		api.post<Favorite>("/api/v1/me/favorites", body),
	removeFavorite: (id: number) => api.delete(`/api/v1/me/favorites/${id}`),

	listSubscriptions: (params: PageParams) =>
		api.get<Paged<Subscription>>("/api/v1/me/subscriptions", params),
	createSubscription: (body: UpsertSubscriptionRequest) =>
		api.post<Subscription>("/api/v1/me/subscriptions", body),
	updateSubscription: (id: number, body: UpsertSubscriptionRequest) =>
		api.put<Subscription>(`/api/v1/me/subscriptions/${id}`, body),
	deleteSubscription: (id: number) =>
		api.delete(`/api/v1/me/subscriptions/${id}`),
};
