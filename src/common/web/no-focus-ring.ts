import { Platform } from "react-native";

/**
 * Switches off the browser's own focus ring on text fields, for the web build.
 *
 * The browser draws it as a black box inside the field's rounded border, and
 * every field already shows focus its own way. The shared Input turned it off
 * for itself; this covers the plain TextInputs too — search boxes, chat, the
 * group name — in one place rather than screen by screen.
 *
 * Only text fields: buttons and links keep their ring, which is how someone
 * moving through the page with the keyboard sees where they are.
 */
if (Platform.OS === "web") {
	if (typeof document !== "undefined") {
		const style = document.createElement("style");
		style.setAttribute("data-bus-tracking", "no-focus-ring");
		style.textContent = "input:focus, textarea:focus { outline: none; }";
		document.head.appendChild(style);
	}

	// Suppress deprecated pointerEvents prop warning originating from third-party libraries on React Native Web
	const originalWarn = console.warn;
	console.warn = (...args: unknown[]) => {
		if (
			typeof args[0] === "string" &&
			args[0].includes(
				"props.pointerEvents is deprecated. Use style.pointerEvents",
			)
		) {
			return;
		}
		originalWarn(...args);
	};
}
