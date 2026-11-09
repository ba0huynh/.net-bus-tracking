import type { ReactNode } from "react";

// react-dom ships no types here and is only ever loaded by the web bundle.
const { createPortal } = require("react-dom") as {
	createPortal: (children: ReactNode, target: Element) => ReactNode;
};

/**
 * Draws its children straight into the page body, so nothing between here and
 * the window (a scroll view, an `overflow: hidden` card) can clip them. Used
 * for a picture being dragged across the page.
 */
export default function BodyPortal({ children }: { children: ReactNode }) {
	return createPortal(children, document.body);
}
