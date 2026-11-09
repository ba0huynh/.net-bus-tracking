import { api } from "../client";
import type {
	CreateFavoriteRequest,
	Favorite,
	PageParams,
	Paged,
	Subscription,
	UpsertSubscriptionRequest,
} from "../types";

/** PassengerExperience — the signed-in user's favourites and alerts. */
export const passengerApi = {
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
