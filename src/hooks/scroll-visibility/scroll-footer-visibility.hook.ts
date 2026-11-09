import { useRef, useState } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import type { ScrollVisibilityHookOptions } from "./scroll-visibility.hook";

export function useScrollFooterVisibility({
	threshold = 150,
	topOffset = 20,
	bottomOffset = 24,
}: ScrollVisibilityHookOptions = {}) {
	const [visible, setVisible] = useState(true);
	const lastY = useRef(0);
	const accumulated = useRef(0);

	const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
		const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
		const y = contentOffset.y;
		const delta = y - lastY.current;
		lastY.current = y;

		// How much scrolling is left, measured off the event rather than a fixed
		// position: where "the bottom" is depends on how long the page is, and the
		// footer is what the reader has come down here for.
		const distanceToEnd = contentSize.height - layoutMeasurement.height - y;

		if (y <= topOffset || distanceToEnd <= bottomOffset) {
			accumulated.current = 0;
			setVisible(true);
			return;
		}

		if (
			(delta > 0 && accumulated.current < 0) ||
			(delta < 0 && accumulated.current > 0)
		) {
			accumulated.current = 0;
		}
		accumulated.current += delta;

		if (accumulated.current > threshold) {
			accumulated.current = 0;
			setVisible(false);
		} else if (accumulated.current < -threshold) {
			accumulated.current = 0;
			setVisible(true);
		}
	};

	/** Forces the footer back into view (e.g. the form just became dirty). */
	const show = () => {
		accumulated.current = 0;
		setVisible(true);
	};

	return { onScroll, visible, show };
}
