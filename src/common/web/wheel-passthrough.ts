import { Platform } from "react-native";

/**
 * Lets the mouse wheel scroll a centered page from anywhere on the screen.
 *
 * On wide windows some screens are a centered column with empty space either
 * side. That space is outside the column's scroll area, so a wheel over it did
 * nothing. When nothing under the cursor can scroll, the wheel goes to the
 * scroll area in the middle of the window, at the cursor's height.
 */
function scrollableParent(
	start: Element | null,
	dy: number,
): HTMLElement | null {
	let node = start as HTMLElement | null;
	while (node && node !== document.body) {
		const { overflowY } = getComputedStyle(node);
		if (
			(overflowY === "auto" || overflowY === "scroll") &&
			node.scrollHeight > node.clientHeight &&
			// Still room to go that way; otherwise let an outer one take it.
			(dy < 0
				? node.scrollTop > 0
				: node.scrollTop + node.clientHeight < node.scrollHeight)
		) {
			return node;
		}
		node = node.parentElement;
	}
	return null;
}

if (Platform.OS === "web" && typeof window !== "undefined") {
	window.addEventListener(
		"wheel",
		(event) => {
			if (event.defaultPrevented || event.ctrlKey || !event.deltaY) return;
			if (scrollableParent(event.target as Element, event.deltaY)) return;
			const centre = document.elementFromPoint(
				window.innerWidth / 2,
				event.clientY,
			);
			const target = scrollableParent(centre, event.deltaY);
			if (!target) return;
			const unit =
				event.deltaMode === 1
					? 16
					: event.deltaMode === 2
						? window.innerHeight
						: 1;
			target.scrollBy({ top: event.deltaY * unit });
		},
		{ passive: true },
	);
}
