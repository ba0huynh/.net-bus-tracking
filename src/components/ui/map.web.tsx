import AsyncStorage from "@react-native-async-storage/async-storage";
import * as maplibregl from "maplibre-gl";
import mapStyleJson from "@/../assets/maps/map.json";
import mapDarkStyleJson from "@/../assets/maps/map-dark.json";
import { DEFAULT_MAP_CENTER, isUsableCoordinate } from "@/common/constants/map";
import { FONT } from "@/common/styles/font";
import { useTheme } from "@/hooks/contexts/theme.context";
import "maplibre-gl/dist/maplibre-gl.css";
import type React from "react";
import { type JSX, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

if (typeof window !== "undefined") {
	try {
		maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
	} catch {}
}

type CameraRef = any;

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
		/** Shown in a small popup while the pointer is over the pin (name, then address). */
		title?: string;
		description?: string;
	}[];
	locked?: boolean;
};

const ensureMapLibreCSS = () => {
	if (typeof document === "undefined") return;
	const ID = "maplibre-gl-web-css";
	if (!document.getElementById(ID)) {
		const link = document.createElement("link");
		link.id = ID;
		link.rel = "stylesheet";
		link.href = "https://unpkg.com/maplibre-gl@5.18.0/dist/maplibre-gl.css";
		document.head.appendChild(link);
	}
};

export const Map = ({ camera, markers, select, locked = false }: Props) => {
	const { isDark, colors } = useTheme();
	const containerRef = useRef<HTMLDivElement | null>(null);
	const mapRef = useRef<maplibregl.Map | null>(null);
	const [isMapReady, setIsMapReady] = useState(false);
	const selectRef = useRef(select);
	selectRef.current = select;
	const renderedMarkersRef = useRef<maplibregl.Marker[]>([]);

	// Where the map starts
	const startCenter =
		[
			camera?.defaultSettings?.centerCoordinate,
			camera?.centerCoordinate,
			markers?.[0]?.coordinate,
		].find(isUsableCoordinate) ?? DEFAULT_MAP_CENTER;
	const startZoom =
		camera?.defaultSettings?.zoomLevel ?? camera?.zoomLevel ?? 12;

	// Initialize MapLibre GL
	useEffect(() => {
		if (!containerRef.current) return;
		ensureMapLibreCSS();

		if (typeof window !== "undefined") {
			try {
				maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
			} catch {}
		}

		const map = new maplibregl.Map({
			container: containerRef.current,
			style: (isDark ? mapDarkStyleJson : mapStyleJson) as any,
			center: [startCenter.longitude, startCenter.latitude],
			zoom: startZoom,
			attributionControl: false,
			interactive: !locked,
		});

		mapRef.current = map;

		const transparentPixel = {
			width: 1,
			height: 1,
			data: new Uint8Array([0, 0, 0, 0]),
		};
		map.setMissingStyleImageResolver((id: string) => {
			if (!map.hasImage(id)) {
				map.addImage(id, transparentPixel);
			}
		});

		map.on("load", () => {
			setIsMapReady(true);
			map.resize();
		});

		map.on("click", (e: any) => {
			if (locked) return;
			const { lng, lat } = e.lngLat;
			selectRef.current?.onSelect({ latitude: lat, longitude: lng });
			AsyncStorage.setItem(
				"user-location",
				JSON.stringify({ location: { latitude: lat, longitude: lng } }),
			);
		});

		// Support camera.ref imperative calls if needed
		if (camera?.ref) {
			(camera.ref as any).current = {
				setCamera: (opts: any) => {
					if (!mapRef.current) return;
					if (opts.centerCoordinate) {
						mapRef.current.flyTo({
							center: [opts.centerCoordinate[0], opts.centerCoordinate[1]],
							zoom: opts.zoomLevel ?? mapRef.current.getZoom(),
						});
					}
				},
			};
		}

		// ResizeObserver ensures map fills container when it expands or animates
		let ro: ResizeObserver | null = null;
		if (typeof ResizeObserver !== "undefined") {
			ro = new ResizeObserver(() => {
				map.resize();
			});
			ro.observe(containerRef.current);
		}

		return () => {
			ro?.disconnect();
			map.remove();
			mapRef.current = null;
			setIsMapReady(false);
		};
	}, [isDark, locked]);

	// Handle camera center coordinate changes
	useEffect(() => {
		const map = mapRef.current;
		if (!map || !isUsableCoordinate(camera?.centerCoordinate)) return;
		const currentCenter = map.getCenter();
		const targetLng = camera.centerCoordinate.longitude;
		const targetLat = camera.centerCoordinate.latitude;

		if (
			Math.abs(currentCenter.lng - targetLng) > 0.0001 ||
			Math.abs(currentCenter.lat - targetLat) > 0.0001
		) {
			map.flyTo({
				center: [targetLng, targetLat],
				zoom: camera.zoomLevel ?? map.getZoom(),
				essential: true,
			});
		} else if (
			camera.zoomLevel !== undefined &&
			Math.abs(map.getZoom() - camera.zoomLevel) > 0.01
		) {
			// Same spot, new zoom (the radius preview): follow it too.
			map.easeTo({ zoom: camera.zoomLevel, duration: 250 });
		}
	}, [
		camera?.centerCoordinate?.latitude,
		camera?.centerCoordinate?.longitude,
		camera?.zoomLevel,
	]);

	// Handle markers & selected marker
	useEffect(() => {
		const map = mapRef.current;
		if (!map || !isMapReady) return;

		// Clear old markers
		renderedMarkersRef.current.forEach((m) => {
			m.remove();
		});
		renderedMarkersRef.current = [];

		// Render list markers
		markers?.forEach((markerData) => {
			const el = document.createElement("div");
			el.style.cursor = "pointer";
			el.style.display = "flex";
			el.style.alignItems = "center";
			el.style.justifyContent = "center";
			el.innerHTML = `
        <svg width="30" height="40" viewBox="0 0 24 36" fill="none" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));">
          <path d="M12 0C5.373 0 0 5.373 0 12C0 21 12 36 12 36C12 36 24 21 24 12C24 5.373 18.627 0 12 0Z" fill="${colors.primary}" />
          <circle cx="12" cy="12" r="5" fill="#ffffff" />
        </svg>
      `;

			const m = new maplibregl.Marker({ element: el, anchor: "bottom" })
				.setLngLat([
					markerData.coordinate.longitude,
					markerData.coordinate.latitude,
				])
				.addTo(map);

			if (markerData.title || markerData.description) {
				attachHoverLabel(map, m, el, markerData, {
					text: colors.text,
					muted: colors.textMuted,
					background: colors.surface,
				});
			}

			renderedMarkersRef.current.push(m);
		});

		// Render selection marker
		if (select?.marker) {
			const el = document.createElement("div");
			el.style.width = "22px";
			el.style.height = "22px";
			el.style.backgroundColor = "red";
			el.style.borderRadius = "50%";
			el.style.border = "2px solid #fff";
			el.style.boxShadow = "0 2px 6px rgba(0,0,0,0.35)";

			const m = new maplibregl.Marker({ element: el, anchor: "center" })
				.setLngLat([select.marker.longitude, select.marker.latitude])
				.addTo(map);

			renderedMarkersRef.current.push(m);
		}
	}, [
		isMapReady,
		markers,
		select?.marker,
		colors.primary,
		colors.text,
		colors.textMuted,
		colors.surface,
	]);

	return (
		<View style={styles.container}>
			<div
				ref={containerRef}
				style={{
					width: "100%",
					height: "100%",
					position: "relative",
					overflow: "hidden",
				}}
			/>
		</View>
	);
};

/**
 * A label above a pin: shown while the pointer is over it, and toggled by a tap
 * on touch screens, which have no hover.
 *
 * The text is set with `textContent`, never as HTML — place names and
 * addresses are typed by employers.
 */
function attachHoverLabel(
	map: maplibregl.Map,
	marker: maplibregl.Marker,
	el: HTMLElement,
	{ title, description }: { title?: string; description?: string },
	tone: { text: string; muted: string; background: string },
) {
	const box = document.createElement("div");
	box.style.fontFamily = `${FONT.regular}, system-ui, sans-serif`;
	box.style.maxWidth = "240px";
	if (title) {
		const t = document.createElement("div");
		t.textContent = title;
		t.style.fontFamily = `${FONT.bold}, system-ui, sans-serif`;
		t.style.fontSize = "13px";
		t.style.lineHeight = "18px";
		t.style.color = tone.text;
		box.appendChild(t);
	}
	if (description && description !== title) {
		const d = document.createElement("div");
		d.textContent = description;
		d.style.fontSize = "12px";
		d.style.lineHeight = "17px";
		d.style.marginTop = title ? "2px" : "0";
		d.style.color = tone.muted;
		box.appendChild(d);
	}

	const popup = new maplibregl.Popup({
		closeButton: false,
		closeOnClick: false,
		// The pin is 40px tall and anchored at its tip.
		offset: [0, -40],
		maxWidth: "260px",
	}).setDOMContent(box);
	popup.on("open", () => {
		const content = popup
			.getElement()
			?.querySelector<HTMLElement>(".maplibregl-popup-content");
		if (content) {
			content.style.background = tone.background;
			content.style.borderRadius = "10px";
			content.style.padding = "8px 10px";
			content.style.boxShadow = "0 6px 18px rgba(15, 23, 42, 0.18)";
		}
		const tip = popup
			.getElement()
			?.querySelector<HTMLElement>(".maplibregl-popup-tip");
		if (tip) tip.style.borderTopColor = tone.background;
	});

	const show = () => {
		if (!popup.isOpen()) popup.setLngLat(marker.getLngLat()).addTo(map);
	};
	const hide = () => popup.remove();
	el.addEventListener("mouseenter", show);
	el.addEventListener("mouseleave", hide);
	el.addEventListener("click", (e) => {
		e.stopPropagation();
		if (popup.isOpen()) hide();
		else show();
	});
	// Taken down with the marker when the markers are redrawn.
	const remove = marker.remove.bind(marker);
	marker.remove = () => {
		hide();
		return remove();
	};
}

const styles = StyleSheet.create({
	container: {
		width: "100%",
		height: "100%",
		overflow: "hidden",
	},
});

export default Map;
