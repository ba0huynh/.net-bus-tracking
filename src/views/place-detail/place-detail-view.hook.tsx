import { useLocalSearchParams } from "expo-router";
import type { PlaceType } from "@/entities/place.entity";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { updatePlaceDetail, upsertPlace } from "@/features/place/place.keys";
import { usePlaceDetail } from "@/features/place/place.query";

export default function usePlaceDetailView() {
	const { id: placeId } = useLocalSearchParams<{ id: string }>();
	const {
		state: { isLoading: isLoadingAuth },
		token,
	} = useAuth();
	const detail = usePlaceDetail(placeId);
	const place = detail.data ?? null;
	// A place can be missing (deleted elsewhere, stale deep link); that is a
	// final state, not a still-loading one. Only when there is nothing to
	// show: a later re-read that fails must not take the form away.
	const notFound = !place && detail.isError;
	const isLoading = isLoadingAuth || (!place && !notFound && !!token);

	function handleSubmitted(saved: PlaceType) {
		// Keep the list screen in step with the edit that just landed.
		const { id, name, address, location } = saved;
		upsertPlace({ id, name, address, location });
		updatePlaceDetail(id, (current) => ({
			...current,
			name,
			address,
			location,
		}));
	}

	return { place, isLoading, notFound, handleSubmitted };
}
