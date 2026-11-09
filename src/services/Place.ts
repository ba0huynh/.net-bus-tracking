import { isUsableCoordinate } from "@/common/constants/map";
import type AutoCompleteAddress from "@/common/interfaces/AutoCompleteAddress";
import type { Coordinate } from "@/common/interfaces/Location";
import API_ROUTES from "@/constants/route";
import api from "@/utils/api";

export function isValidPlaceName(name?: string | null): name is string {
	if (!name) return false;
	const trimmed = name.trim();
	return (
		trimmed.length > 0 &&
		trimmed.toLowerCase() !== "null" &&
		trimmed.toLowerCase() !== "undefined"
	);
}

export function getPlaceDisplayName(
	place?: { name?: string | null; address?: string | null } | null,
): string {
	if (!place) return "";
	if (isValidPlaceName(place.name)) return place.name.trim();
	return place.address?.trim() ?? "";
}

export class PlaceServices {
	/**
	 * Addresses, places and cities in Vietnam that match what is being typed.
	 * `near` ranks the closer ones first.
	 *
	 * Goes through our server, which holds the Radar key and decides what to
	 * search for (see `place-autocomplete.service.ts`): the app used to call
	 * Radar itself, with the key inside the bundle.
	 */
	public static async autocompleteAddress(
		query: string,
		{ near }: { near?: Coordinate | null } = {},
	): Promise<AutoCompleteAddress[]> {
		try {
			// Every keystroke would otherwise toast a failure; the search box
			// already shows "no results".
			const response = await api.fetch(API_ROUTES.places.autocomplete, {
				method: "GET",
				params: {
					query,
					...(isUsableCoordinate(near)
						? { latitude: near.latitude, longitude: near.longitude }
						: {}),
				},
				silentMessage: true,
			});
			if (!response.ok) return [];
			const data = await response.json();
			return Array.isArray(data) ? data : [];
		} catch (error) {
			console.error("Error in autocompleteAddress:", error);
			return [];
		}
	}
}
