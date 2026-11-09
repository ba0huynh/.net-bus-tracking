import { useMutation, useQuery } from "@tanstack/react-query";
import { useSession } from "@/features/auth/session";
import { queryClient } from "@/features/query/query-client";
import { passengerApi } from "../endpoints/passenger";
import { qk } from "../query-keys";
import type {
	CreateFavoriteRequest,
	Favorite,
	Paged,
	UpsertSubscriptionRequest,
} from "../types";

const ALL = { page: 1, pageSize: 100 };

export function useFavorites() {
	const { isSignedIn } = useSession();
	return useQuery({
		queryKey: qk.passenger.favorites,
		queryFn: () => passengerApi.listFavorites(ALL),
		enabled: isSignedIn,
	});
}

/** The favourite for a route or stop, if the user saved it. */
export function useFavoriteFor(kind: "Route" | "Stop", id: number) {
	const { data } = useFavorites();
	return data?.items.find((f) =>
		kind === "Route" ? f.routeId === id : f.stopId === id,
	);
}

export function useAddFavorite() {
	return useMutation({
		mutationFn: (body: CreateFavoriteRequest) => passengerApi.addFavorite(body),
		onSuccess: (favorite) => {
			queryClient.setQueryData<Paged<Favorite>>(
				qk.passenger.favorites,
				(old) => (old ? { ...old, items: [...old.items, favorite] } : old),
			);
			void queryClient.invalidateQueries({ queryKey: qk.passenger.favorites });
		},
		meta: { successMessage: "favorites.added" },
	});
}

export function useRemoveFavorite() {
	return useMutation({
		mutationFn: (id: number) => passengerApi.removeFavorite(id),
		// Removed from the list at once; put back if the server refuses.
		onMutate: async (id) => {
			await queryClient.cancelQueries({ queryKey: qk.passenger.favorites });
			const previous = queryClient.getQueryData<Paged<Favorite>>(
				qk.passenger.favorites,
			);
			queryClient.setQueryData<Paged<Favorite>>(
				qk.passenger.favorites,
				(old) =>
					old ? { ...old, items: old.items.filter((f) => f.id !== id) } : old,
			);
			return { previous };
		},
		onError: (_e, _id, ctx) =>
			queryClient.setQueryData(qk.passenger.favorites, ctx?.previous),
		onSettled: () =>
			queryClient.invalidateQueries({ queryKey: qk.passenger.favorites }),
	});
}

export function useSubscriptions() {
	const { isSignedIn } = useSession();
	return useQuery({
		queryKey: qk.passenger.subscriptions,
		queryFn: () => passengerApi.listSubscriptions(ALL),
		enabled: isSignedIn,
	});
}

export function useSaveSubscription() {
	return useMutation({
		mutationFn: ({
			id,
			body,
		}: {
			id?: number;
			body: UpsertSubscriptionRequest;
		}) =>
			id
				? passengerApi.updateSubscription(id, body)
				: passengerApi.createSubscription(body),
		onSettled: () =>
			queryClient.invalidateQueries({ queryKey: qk.passenger.subscriptions }),
		meta: { successMessage: "subscriptions.saved" },
	});
}

export function useDeleteSubscription() {
	return useMutation({
		mutationFn: (id: number) => passengerApi.deleteSubscription(id),
		onSettled: () =>
			queryClient.invalidateQueries({ queryKey: qk.passenger.subscriptions }),
	});
}
