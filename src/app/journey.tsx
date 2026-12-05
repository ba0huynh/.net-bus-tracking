import { useLocalSearchParams } from "expo-router";
import JourneyView, { type JourneyPlace } from "@/views/passenger/journey-view";

type Params = {
	fromLat?: string;
	fromLon?: string;
	fromName?: string;
	toLat?: string;
	toLon?: string;
	toName?: string;
};

function place(
	lat: string | undefined,
	lon: string | undefined,
	name: string | undefined,
): JourneyPlace | null {
	const latitude = Number(lat);
	const longitude = Number(lon);
	if (!lat || !lon || !Number.isFinite(latitude) || !Number.isFinite(longitude))
		return null;
	return { latitude, longitude, label: name ?? `${lat}, ${lon}` };
}

/** /journey?toLat=…&toLon=…&toName=… — both ends optional. */
export default function JourneyScreen() {
	const p = useLocalSearchParams<Params>();
	return (
		<JourneyView
			initialFrom={place(p.fromLat, p.fromLon, p.fromName)}
			initialTo={place(p.toLat, p.toLon, p.toName)}
		/>
	);
}
