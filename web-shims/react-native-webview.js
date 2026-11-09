// Web stand-in for react-native-webview: an iframe, which is what a web view
// is on the web. Covers the props the app uses — `source.uri`, `style`,
// `onLoadStart`, `onLoadEnd`.
import { createElement, useEffect } from "react";
import { StyleSheet } from "react-native";

export function WebView({ source, style, onLoadStart, onLoadEnd }) {
  const uri = source?.uri;

  useEffect(() => {
    if (uri) onLoadStart?.();
  }, [uri]);

  return createElement("iframe", {
    src: uri,
    title: uri,
    onLoad: () => onLoadEnd?.(),
    style: {
      border: 0,
      width: "100%",
      height: "100%",
      ...StyleSheet.flatten(style),
    },
  });
}

export default WebView;
