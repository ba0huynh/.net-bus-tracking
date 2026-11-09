import AsyncStorage from "@react-native-async-storage/async-storage";
import * as z from "zod";
import { create } from "zustand";
import { DEFAULT_MAP_CENTER, isUsableCoordinate } from "@/common/constants/map";
import type { Coordinate } from "@/common/interfaces/Location";
import api from "@/utils/api";

const CoordinateSchema = z.object({
	latitude: z.coerce.number(),
	longitude: z.coerce.number(),
});

/**
 * A rough location from the device's IP, or null if there is none to be had.
 *
 * The API sends latitude and longitude as strings, which used to go straight
 * to the map unparsed; and when it fails (a used-up quota, no network) there
 * is no `location` at all. Either way the map opened at 0,0, in the sea.
 */
async function getUserLocation(): Promise<Coordinate | null> {
	try {
		const response = await api.fetchJson<{ location?: unknown }>(
			"https://api.ipgeolocation.io/v2/ipgeo?apiKey=8eef4b6b69cf408fa370a243286b1d00",
			{ method: "GET" },
		);
		const parsed = CoordinateSchema.safeParse(response?.location);
		if (!parsed.success || !isUsableCoordinate(parsed.data)) return null;
		const location = parsed.data;
		AsyncStorage.setItem("user-location", JSON.stringify({ location }));
		return location;
	} catch {
		return null;
	}
}
const UserLocationSchema = z.preprocess(
	(val) => {
		if (typeof val !== "string") return val;
		try {
			return JSON.parse(val);
		} catch {
			return null;
		}
	},
	z.object({ location: CoordinateSchema }),
);
type ShiftStore = {
	cached: Coordinate | null;
	fetchUserLocationCached: () => Promise<void>;
	setCurrnet: (coordinate: Coordinate) => void;
	current: Coordinate | null;
};

export const useUserLocationStore = create<ShiftStore>((set, get) => ({
	cached: null,
	current: null,
	fetchUserLocationCached: async () => {
		if (get().cached) return;
		const raw = await AsyncStorage.getItem("user-location").catch(() => null);
		const cache = UserLocationSchema.safeParse(raw);

		// A bad value saved by an earlier version (0,0) is passed over, not kept.
		if (cache.success && isUsableCoordinate(cache.data.location)) {
			set({ cached: cache.data.location });
			return;
		}

		// Nothing from the IP either: the default, so the map still opens
		// somewhere sensible.
		set({ cached: (await getUserLocation()) ?? DEFAULT_MAP_CENTER });
	},
	setCurrnet: (location) => {
		AsyncStorage.setItem("user-location", JSON.stringify({ location }));

		set({ cached: location, current: location });
	},
}));
