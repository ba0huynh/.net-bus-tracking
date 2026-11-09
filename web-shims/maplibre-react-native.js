import React, { createElement, forwardRef, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import mapDarkStyleJson from "../assets/maps/map-dark.json";
import mapStyleJson from "../assets/maps/map.json";

if (typeof window !== "undefined") {
  try {
    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
  } catch {}
}

export const MapView = ({
  style,
  mapStyle,
  children,
  onPress,
  scrollEnabled = true,
  zoomEnabled = true,
  onDidFinishLoadingMap,
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;

    if (typeof window !== "undefined") {
      try {
        maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
      } catch {}
    }

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: mapStyle || mapStyleJson,
      center: [106.660172, 10.762622],
      zoom: 12,
      attributionControl: false,
      interactive: scrollEnabled || zoomEnabled,
    });

    mapRef.current = map;

    const transparentPixel = { width: 1, height: 1, data: new Uint8Array([0, 0, 0, 0]) };
    map.setMissingStyleImageResolver((id) => {
      if (!map.hasImage(id)) {
        map.addImage(id, transparentPixel);
      }
    });

    map.on("load", () => {
      setIsReady(true);
      map.resize();
      if (onDidFinishLoadingMap) onDidFinishLoadingMap();
    });

    map.on("click", (e) => {
      if (onPress) {
        onPress({
          geometry: {
            coordinates: [e.lngLat.lng, e.lngLat.lat],
          },
        });
      }
    });

    let ro = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => map.resize());
      ro.observe(containerRef.current);
    }

    return () => {
      ro?.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  return createElement(
    View,
    { style: [{ width: "100%", height: "100%", overflow: "hidden" }, style] },
    createElement("div", {
      ref: containerRef,
      style: { width: "100%", height: "100%", position: "relative", overflow: "hidden" },
    }),
    isReady ? children : null,
  );
};

export const Camera = forwardRef((props, ref) => null);
export const CameraRef = {};
export const PointAnnotation = () => null;

export default { MapView, Camera, CameraRef, PointAnnotation };
