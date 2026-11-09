import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { useScrollFooterVisibility } from "./scroll-footer-visibility.hook";
import { useScrollHeaderVisibility } from "./scroll-header-visibility.hook";

export interface ScrollVisibilityHookOptions {
	/** Distance (px) of continuous movement needed before flipping visibility */
	threshold?: number;
	/** Always show the header within this distance of the top */
	topOffset?: number;
	/** Always show within this distance of the end of the content */
	bottomOffset?: number;
}
export default function useScrollVisibility(
	{
		header: headerOptions,
		footer: footerOptions,
	}: {
		header: ScrollVisibilityHookOptions;
		footer: ScrollVisibilityHookOptions;
	} = {
		footer: { threshold: 150, bottomOffset: 24, topOffset: 20 },
		header: { threshold: 150, topOffset: 20, bottomOffset: 24 },
	},
) {
	const { onScroll: onScrollFooter, visible: visibleFooter } =
		useScrollFooterVisibility(footerOptions);
	const { onScroll: onScrollHeader, visible: visibleHeader } =
		useScrollHeaderVisibility(headerOptions);

	const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
		onScrollFooter(event);
		onScrollHeader(event);
	};
	return {
		onScroll,
		visible: { header: visibleHeader, footer: visibleFooter },
	};
}
