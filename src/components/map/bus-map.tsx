import {
	Camera,
	type CameraRef,
	CircleLayer,
	LineLayer,
	MapView,
	ShapeSource,
	SymbolLayer,
} from "@maplibre/maplibre-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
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

/**
 * The app's map on iOS and Android (MapLibre Native), drawn with the style in
 * assets/maps/map.json. Routes, stops and buses are GeoJSON layers rather
 * than views, so hundreds of stops stay smooth. bus-map.web.tsx is the same
 * map for the browser.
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
	const camera = useRef<CameraRef>(null);
	const [ready, setReady] = useState(false);

	const routeShape = useMemo(() => routesToGeoJSON(routes), [routes]);
	const stopShape = useMemo(() => stopsToGeoJSON(stops), [stops]);
	const vehicleShape = useMemo(() => vehiclesToGeoJSON(vehicles), [vehicles]);
	const markerShape = useMemo(() => markersToGeoJSON(markers), [markers]);
	const userShape = useMemo(() => pointToGeoJSON(userLocation), [userLocation]);

	const key = focusKey(focus);
	// biome-ignore lint/correctness/useExhaustiveDependencies: moves only when the focus identity changes
	useEffect(() => {
		if (!ready || !focus) return;
		if (focus.kind === "center") {
			camera.current?.setCamera({
				centerCoordinate: [focus.center.longitude, focus.center.latitude],
				zoomLevel: focus.zoom ?? 15,
				animationDuration: 600,
			});
			return;
		}
		const b = boundsOf(focus.coordinates);
		if (b) camera.current?.fitBounds(b[1], b[0], [60, 40, 60, 40], 600);
	}, [key, ready]);

	return (
		<View style={styles.container}>
			<MapView
				style={styles.map}
				mapStyle={mapStyle}
				logoEnabled={false}
				compassEnabled={false}
				onDidFinishLoadingMap={() => setReady(true)}
				onPress={(feature) => {
					if (!onMapPress || feature.geometry.type !== "Point") return;
					const [longitude, latitude] = feature.geometry.coordinates;
					onMapPress({ latitude, longitude });
				}}
			>
				<Camera
					ref={camera}
					defaultSettings={{
						centerCoordinate: DEFAULT_CENTER,
						zoomLevel: DEFAULT_ZOOM,
					}}
				/>

				<ShapeSource id="routes" shape={routeShape}>
					<LineLayer
						id="route-casing"
						filter={["==", ["get", "dashed"], 0]}
						style={{
							lineColor: "#ffffff",
							lineWidth: ["+", ["get", "width"], 3],
							lineOpacity: ["get", "opacity"],
							lineCap: "round",
							lineJoin: "round",
						}}
					/>
					<LineLayer
						id="route-line"
						filter={["==", ["get", "dashed"], 0]}
						style={{
							lineColor: ["get", "color"],
							lineWidth: ["get", "width"],
							lineOpacity: ["get", "opacity"],
							lineCap: "round",
							lineJoin: "round",
						}}
					/>
					<LineLayer
						id="route-dashed"
						filter={["==", ["get", "dashed"], 1]}
						style={{
							lineColor: ["get", "color"],
							lineWidth: ["get", "width"],
							lineOpacity: ["get", "opacity"],
							lineDasharray: [1, 1.5],
							lineCap: "round",
							lineJoin: "round",
						}}
					/>
				</ShapeSource>

				<ShapeSource
					id="stops"
					shape={stopShape}
					onPress={(e) => {
						const id = e.features[0]?.properties?.stopId;
						if (typeof id === "number") onStopPress?.(id);
					}}
				>
					<CircleLayer
						id="stop-circle"
						style={{
							circleRadius: ["case", ["==", ["get", "selected"], 1], 8, 5],
							circleColor: "#ffffff",
							circleStrokeWidth: 2.5,
							circleStrokeColor: [
								"case",
								["==", ["get", "selected"], 1],
								colors.danger,
								colors.primary,
							],
						}}
					/>
					<SymbolLayer
						id="stop-label"
						minZoomLevel={labelMinZoom}
						style={{
							textField: ["get", "name"],
							textFont: ["Noto Sans Regular"],
							textSize: 12,
							textOffset: [0, 1.2],
							textAnchor: "top",
							textColor: colors.text,
							textHaloColor: colors.background,
							textHaloWidth: 1.5,
							textOptional: true,
						}}
					/>
				</ShapeSource>

				<ShapeSource
					id="vehicles"
					shape={vehicleShape}
					onPress={(e) => {
						const id = e.features[0]?.properties?.vehicleId;
						if (typeof id === "number") onVehiclePress?.(id);
					}}
				>
					<CircleLayer
						id="vehicle-halo"
						style={{
							circleRadius: 14,
							circleColor: ["get", "color"],
							circleOpacity: 0.25,
						}}
					/>
					<CircleLayer
						id="vehicle-dot"
						style={{
							circleRadius: 8,
							circleColor: ["get", "color"],
							circleStrokeWidth: 2.5,
							circleStrokeColor: "#ffffff",
						}}
					/>
					<SymbolLayer
						id="vehicle-label"
						style={{
							textField: ["get", "label"],
							textFont: ["Noto Sans Bold"],
							textSize: 11,
							textOffset: [0, -1.8],
							textColor: colors.text,
							textHaloColor: colors.background,
							textHaloWidth: 1.5,
							textAllowOverlap: true,
						}}
					/>
				</ShapeSource>

				<ShapeSource id="markers" shape={markerShape}>
					<CircleLayer
						id="marker-dot"
						style={{
							circleRadius: 9,
							circleColor: ["get", "color"],
							circleStrokeWidth: 3,
							circleStrokeColor: "#ffffff",
						}}
					/>
					<SymbolLayer
						id="marker-label"
						style={{
							textField: ["get", "label"],
							textFont: ["Noto Sans Bold"],
							textSize: 12,
							textOffset: [0, -1.6],
							textAnchor: "bottom",
							textColor: colors.text,
							textHaloColor: colors.background,
							textHaloWidth: 1.5,
							textAllowOverlap: true,
						}}
					/>
				</ShapeSource>

				{/* Not MapLibre's <UserLocation>: in 10.x its native location updates
				    use ReactNativeHost, which crashes the New Architecture. */}
				<ShapeSource id="user" shape={userShape}>
					<CircleLayer
						id="user-dot"
						style={{
							circleRadius: 7,
							circleColor: "#2563EB",
							circleStrokeWidth: 3,
							circleStrokeColor: "#ffffff",
						}}
					/>
				</ShapeSource>
			</MapView>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1, overflow: "hidden" },
	map: { flex: 1 },
});
