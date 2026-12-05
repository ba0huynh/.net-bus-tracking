import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import mapStyle from "@/../assets/maps/map.json";
import { useTheme } from "@/hooks/contexts/theme.context";
import type { BusMapProps } from "./map.types";
import {
	boundsOf,
	DEFAULT_CENTER,
	DEFAULT_ZOOM,
	focusKey,
	markersToGeoJSON,
	pointToGeoJSON,
	routesToGeoJSON,
	stopsToGeoJSON,
	vehiclesToGeoJSON,
} from "./map.utils";

// maplibre-gl runs its tile parsing in a worker; Metro does not bundle it, so
// it is served from public/ (copied from node_modules/maplibre-gl/dist).
try {
	maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
} catch {}

type Colors = ReturnType<typeof useTheme>["colors"];
const tileOrigin = "https://tiles.openfreemap.org/";
const tileProxy = process.env.EXPO_PUBLIC_MAP_TILE_PROXY;

type Data = {
	routes: GeoJSON.FeatureCollection;
	stops: GeoJSON.FeatureCollection;
	vehicles: GeoJSON.FeatureCollection;
	markers: GeoJSON.FeatureCollection;
	user: GeoJSON.FeatureCollection;
};

/** Sources and layers; added again whenever the base style is swapped. */
function addOverlay(
	map: maplibregl.Map,
	data: Data,
	colors: Colors,
	labelMinZoom: number,
) {
	if (map.getSource("routes")) return;
	map.addSource("routes", { type: "geojson", data: data.routes });
	map.addSource("stops", { type: "geojson", data: data.stops });
	map.addSource("vehicles", { type: "geojson", data: data.vehicles });
	map.addSource("markers", { type: "geojson", data: data.markers });
	map.addSource("user", { type: "geojson", data: data.user });

	map.addLayer({
		id: "route-casing",
		type: "line",
		source: "routes",
		filter: ["==", ["get", "dashed"], 0],
		layout: { "line-cap": "round", "line-join": "round" },
		paint: {
			"line-color": "#ffffff",
			"line-width": ["+", ["get", "width"], 3],
			"line-opacity": ["get", "opacity"],
		},
	});
	map.addLayer({
		id: "route-line",
		type: "line",
		source: "routes",
		filter: ["==", ["get", "dashed"], 0],
		layout: { "line-cap": "round", "line-join": "round" },
		paint: {
			"line-color": ["get", "color"],
			"line-width": ["get", "width"],
			"line-opacity": ["get", "opacity"],
		},
	});
	map.addLayer({
		id: "route-dashed",
		type: "line",
		source: "routes",
		filter: ["==", ["get", "dashed"], 1],
		layout: { "line-cap": "round", "line-join": "round" },
		paint: {
			"line-color": ["get", "color"],
			"line-width": ["get", "width"],
			"line-opacity": ["get", "opacity"],
			"line-dasharray": [1, 1.5],
		},
	});
	map.addLayer({
		id: "stop-circle",
		type: "circle",
		source: "stops",
		paint: {
			"circle-radius": ["case", ["==", ["get", "selected"], 1], 8, 5],
			"circle-color": "#ffffff",
			"circle-stroke-width": 2.5,
			"circle-stroke-color": [
				"case",
				["==", ["get", "selected"], 1],
				colors.danger,
				colors.primary,
			],
		},
	});
	map.addLayer({
		id: "stop-label",
		type: "symbol",
		source: "stops",
		minzoom: labelMinZoom,
		layout: {
			"text-field": ["get", "name"],
			"text-font": ["Noto Sans Regular"],
			"text-size": 12,
			"text-offset": [0, 1.2],
			"text-anchor": "top",
			"text-optional": true,
		},
		paint: {
			"text-color": colors.text,
			"text-halo-color": colors.background,
			"text-halo-width": 1.5,
		},
	});
	map.addLayer({
		id: "user-dot",
		type: "circle",
		source: "user",
		paint: {
			"circle-radius": 7,
			"circle-color": "#2563EB",
			"circle-stroke-width": 3,
			"circle-stroke-color": "#ffffff",
		},
	});
	map.addLayer({
		id: "vehicle-halo",
		type: "circle",
		source: "vehicles",
		paint: {
			"circle-radius": 14,
			"circle-color": ["get", "color"],
			"circle-opacity": 0.25,
		},
	});
	map.addLayer({
		id: "vehicle-dot",
		type: "circle",
		source: "vehicles",
		paint: {
			"circle-radius": 8,
			"circle-color": ["get", "color"],
			"circle-stroke-width": 2.5,
			"circle-stroke-color": "#ffffff",
		},
	});
	map.addLayer({
		id: "vehicle-label",
		type: "symbol",
		source: "vehicles",
		layout: {
			"text-field": ["get", "label"],
			"text-font": ["Noto Sans Bold"],
			"text-size": 11,
			"text-offset": [0, -1.8],
			"text-allow-overlap": true,
		},
		paint: {
			"text-color": colors.text,
			"text-halo-color": colors.background,
			"text-halo-width": 1.5,
		},
	});
	map.addLayer({
		id: "marker-dot",
		type: "circle",
		source: "markers",
		paint: {
			"circle-radius": 9,
			"circle-color": ["get", "color"],
			"circle-stroke-width": 3,
			"circle-stroke-color": "#ffffff",
		},
	});
	map.addLayer({
		id: "marker-label",
		type: "symbol",
		source: "markers",
		layout: {
			"text-field": ["get", "label"],
			"text-font": ["Noto Sans Bold"],
			"text-size": 12,
			"text-offset": [0, -1.6],
			"text-anchor": "bottom",
			"text-allow-overlap": true,
		},
		paint: {
			"text-color": colors.text,
			"text-halo-color": colors.background,
			"text-halo-width": 1.5,
		},
	});
}

/**
 * The app's map in the browser (maplibre-gl), drawing the same style file and
 * the same layers as the native map in bus-map.tsx.
 */
export default function BusMap({
	routes,
	stops,
	vehicles,
	markers,
	focus,
	userLocation,
	onStopPress,
	onVehiclePress,
	onMapPress,
	labelMinZoom = 14,
}: BusMapProps) {
	const { colors } = useTheme();
	const containerRef = useRef<HTMLDivElement | null>(null);
	const mapRef = useRef<maplibregl.Map | null>(null);

	const data = useMemo<Data>(
		() => ({
			routes: routesToGeoJSON(routes),
			stops: stopsToGeoJSON(stops),
			vehicles: vehiclesToGeoJSON(vehicles),
			markers: markersToGeoJSON(markers),
			user: pointToGeoJSON(userLocation),
		}),
		[routes, stops, vehicles, markers, userLocation],
	);

	// Latest values for the map's own event handlers.
	const latest = useRef({
		data,
		colors,
		labelMinZoom,
		onStopPress,
		onVehiclePress,
		onMapPress,
	});
	latest.current = {
		data,
		colors,
		labelMinZoom,
		onStopPress,
		onVehiclePress,
		onMapPress,
	};

	// Create the map once.
	useEffect(() => {
		if (!containerRef.current) return;
		const map = new maplibregl.Map({
			container: containerRef.current,
			style: mapStyle as maplibregl.StyleSpecification,
			transformRequest: (url) =>
				tileProxy && url.startsWith(tileOrigin)
					? {
							url: new URL(
								tileProxy + url.slice(tileOrigin.length),
								window.location.origin,
							).href,
						}
					: undefined,
			center: DEFAULT_CENTER,
			zoom: DEFAULT_ZOOM,
			attributionControl: { compact: true },
		});
		mapRef.current = map;

		// Icons the style names but the sprite lacks: draw nothing, not an error.
		map.on("styleimagemissing", (e) => {
			if (!map.hasImage(e.id)) {
				map.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) });
			}
		});
		map.on("style.load", () => {
			const l = latest.current;
			addOverlay(map, l.data, l.colors, l.labelMinZoom);
		});

		let featureClicked = false;
		map.on("click", "stop-circle", (e) => {
			featureClicked = true;
			const id = e.features?.[0]?.properties?.stopId;
			if (id !== undefined) latest.current.onStopPress?.(Number(id));
		});
		map.on("click", "vehicle-dot", (e) => {
			featureClicked = true;
			const id = e.features?.[0]?.properties?.vehicleId;
			if (id !== undefined) latest.current.onVehiclePress?.(Number(id));
		});
		map.on("click", (e) => {
			if (featureClicked) {
				featureClicked = false;
				return;
			}
			latest.current.onMapPress?.({
				latitude: e.lngLat.lat,
				longitude: e.lngLat.lng,
			});
		});
		for (const layer of ["stop-circle", "vehicle-dot"]) {
			map.on("mouseenter", layer, () => {
				map.getCanvas().style.cursor = "pointer";
			});
			map.on("mouseleave", layer, () => {
				map.getCanvas().style.cursor = "";
			});
		}

		const observer = new ResizeObserver(() => map.resize());
		observer.observe(containerRef.current);
		return () => {
			observer.disconnect();
			map.remove();
			mapRef.current = null;
		};
	}, []);

	// New data: replace the GeoJSON in place, no layer rebuild.
	useEffect(() => {
		const map = mapRef.current;
		if (!map) return;
		const set = (id: keyof Data) =>
			(map.getSource(id) as maplibregl.GeoJSONSource | undefined)?.setData(
				data[id],
			);
		set("routes");
		set("stops");
		set("vehicles");
		set("markers");
		set("user");
	}, [data]);

	const key = focusKey(focus);
	// biome-ignore lint/correctness/useExhaustiveDependencies: moves only when the focus identity changes
	useEffect(() => {
		const map = mapRef.current;
		if (!map || !focus) return;
		if (focus.kind === "center") {
			map.flyTo({
				center: [focus.center.longitude, focus.center.latitude],
				zoom: focus.zoom ?? 15,
				essential: true,
			});
			return;
		}
		const b = boundsOf(focus.coordinates);
		if (b) map.fitBounds(b, { padding: 60, duration: 600, maxZoom: 16 });
	}, [key]);

	return (
		<View style={styles.container}>
			<div
				ref={containerRef}
				style={{ position: "absolute", inset: 0, overflow: "hidden" }}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1, overflow: "hidden", position: "relative" },
});
