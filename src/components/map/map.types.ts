import type { Coordinate } from "@/common/interfaces/Location";

/** A route pattern drawn as a line. Coordinates are `[lon, lat]` (GeoJSON). */
export type MapRouteLine = {
	id: string | number;
	color: string;
	coordinates: [number, number][];
	/** Drawn faded, behind the highlighted routes. */
	dimmed?: boolean;
};

export type MapStop = {
	id: number;
	latitude: number;
	longitude: number;
	name: string;
	selected?: boolean;
};

export type MapVehicle = {
	id: number;
	latitude: number;
	longitude: number;
	headingDegrees?: number | null;
	freshness: string;
	color?: string;
	label?: string;
};

/** What the camera should show. A new value moves the camera once. */
export type MapFocus =
	| { kind: "bounds"; coordinates: [number, number][]; key?: string }
	| { kind: "center"; center: Coordinate; zoom?: number; key?: string };

export type BusMapProps = {
	routes?: MapRouteLine[];
	stops?: MapStop[];
	vehicles?: MapVehicle[];
	focus?: MapFocus | null;
	/** Shows the device location dot (asks for permission on native). */
	showUserLocation?: boolean;
	/** The device position when known — drawn on web, where there is no puck. */
	userLocation?: Coordinate | null;
	onStopPress?: (stopId: number) => void;
	onVehiclePress?: (vehicleId: number) => void;
	onMapPress?: (coordinate: Coordinate) => void;
	/** Show stop names from this zoom up. */
	labelMinZoom?: number;
};
