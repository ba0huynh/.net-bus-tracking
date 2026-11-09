import {
	Camera,
	type CameraRef,
	MapView,
	PointAnnotation,
} from "@maplibre/maplibre-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type React from "react";
import { type JSX, useState } from "react";
import { StyleSheet, View } from "react-native";
import mapStyleJson from "@/../assets/maps/map.json";
import mapDarkStyleJson from "@/../assets/maps/map-dark.json";
import { DEFAULT_MAP_CENTER, isUsableCoordinate } from "@/common/constants/map";
import { useTheme } from "@/hooks/contexts/theme.context";
import { Marker } from "../MapMarker";

type Props = {
	camera?: {
		ref?: React.RefObject<CameraRef | null>;
		zoomLevel?: number;
		centerCoordinate?: { latitude: number; longitude: number } | null;
		defaultSettings?: {
			centerCoordinate?: { latitude: number; longitude: number } | null;
			zoomLevel?: number;
		};
	};
	select?: {
		onSelect: (location: { latitude: number; longitude: number }) => void;
		marker?: null | { latitude: number; longitude: number };
	};
	markers?: {
		coordinate: { latitude: number; longitude: number };
		children?: JSX.Element;
		/** Hover label on the web map (name, then address). Not shown on native. */
		title?: string;
		description?: string;
	}[];
	locked?: boolean;
};

export const Map = ({ camera, markers, select, locked = false }: Props) => {
	const { isDark } = useTheme();
	/**
	 * Markers wait for the map to finish loading.
	 *
	 * iOS places a PointAnnotation's view as soon as it is added, and one added
	 * before the map has loaded is positioned against a map that has no viewport
	 * yet — it lands at the map's top-left corner and stays there until something
	 * moves the camera. Adding them after the load puts them where they belong
	 * on the first frame.
	 */
	const [isMapReady, setIsMapReady] = useState(false);

	// Where the map *starts*. Without it the map opens at 0,0 and then jumps to
	// `centerCoordinate`, and anything placed during that first frame is placed
	// against the wrong viewport. Falls back to the live camera props so a
	// caller that only passes a centre still opens on it, then to the default —
	// never 0,0, which is open sea.
	const startCenter =
		[
			camera?.defaultSettings?.centerCoordinate,
			camera?.centerCoordinate,
			markers?.[0]?.coordinate,
		].find(isUsableCoordinate) ?? DEFAULT_MAP_CENTER;
	const startZoom =
		camera?.defaultSettings?.zoomLevel ?? camera?.zoomLevel ?? 12;
	const handlePress = (event: any) => {
		if (!select) return;
		const { geometry } = event;
		const [lng, lat] = geometry.coordinates;
		select.onSelect({ latitude: lat, longitude: lng });
		AsyncStorage.setItem(
			"user-location",
			JSON.stringify({ location: { latitude: lat, longitude: lng } }),
		);
	};
	return (
		<View style={styles.container}>
			<MapView
				style={styles.map}
				mapStyle={isDark ? mapDarkStyleJson : mapStyleJson}
				compassEnabled={false}
				attributionEnabled={false}
				onPress={locked ? undefined : handlePress}
				scrollEnabled={!locked}
				zoomEnabled={!locked}
				rotateEnabled={!locked}
				pitchEnabled={!locked}
				onDidFinishLoadingMap={() => setIsMapReady(true)}
			>
				{camera && (
					<Camera
						ref={camera.ref}
						defaultSettings={{
							centerCoordinate: [startCenter.longitude, startCenter.latitude],
							zoomLevel: startZoom,
						}}
						animationDuration={0}
						centerCoordinate={
							isUsableCoordinate(camera.centerCoordinate)
								? [
										camera.centerCoordinate.longitude,
										camera.centerCoordinate.latitude,
									]
								: undefined
						}
						zoomLevel={camera.zoomLevel}
					/>
				)}

				{isMapReady &&
					markers?.map((marker, indx) => (
						<PointAnnotation
							key={`${marker.coordinate.latitude}-${marker.coordinate.longitude}-${indx}`}
							id={`marker-${indx}`}
							coordinate={[
								marker.coordinate.longitude,
								marker.coordinate.latitude,
							]}
						>
							{marker.children || <Marker />}
						</PointAnnotation>
					))}

				{isMapReady && select?.marker && (
					<PointAnnotation
						id="selected-marker"
						coordinate={[select.marker.longitude, select.marker.latitude]}
					>
						<View
							style={{
								width: 22,
								height: 22,
								backgroundColor: "red",
								borderRadius: 50,
								borderWidth: 2,
								borderColor: "#fff",
							}}
						/>
					</PointAnnotation>
				)}
			</MapView>
		</View>
	);
};

const styles = StyleSheet.create({
	container: { width: "100%", height: "100%" },
	map: { flex: 1 },
});
