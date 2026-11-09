import { Platform } from "react-native";

/**
 * Hides the browser's scrollbars on the web build, app-wide.
 *
 * Every screen scrolls by wheel, trackpad or touch, and the bar down the right
 * edge read as a desktop page rather than the app. Scrolling itself is
 * untouched. Text areas keep theirs, so a long message or description still
 * shows there is more to it.
 */
if (Platform.OS === "web" && typeof document !== "undefined") {
	const style = document.createElement("style");
	style.setAttribute("data-bus-tracking", "hide-scrollbars");
	style.textContent = [
		"*:not(textarea) { scrollbar-width: none; -ms-overflow-style: none; }",
		"*:not(textarea)::-webkit-scrollbar { display: none; width: 0; height: 0; }",
	].join("\n");
	document.head.appendChild(style);
}
