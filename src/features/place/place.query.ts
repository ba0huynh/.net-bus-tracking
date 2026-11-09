import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import PlaceApi from "./api/place.api";
import { placeKeys } from "./place.keys";

/**
 * Every place the employer has saved. One list, shared by the places screen
 * and the place picker in the job form.
 */
export function usePlaces() {
	const { token } = useAuth();
	return useQuery({
		queryKey: placeKeys.list,
		queryFn: () => PlaceApi.getList({ token: token! }),
		enabled: !!token,
	});
}

/** One place with its images. */
export function usePlaceDetail(placeId: string) {
	const { token } = useAuth();
	return useQuery({
		queryKey: placeKeys.detail(placeId),
		queryFn: () => PlaceApi.getDetail({ id: placeId, token: token! }),
		enabled: !!token && !!placeId,
	});
}
