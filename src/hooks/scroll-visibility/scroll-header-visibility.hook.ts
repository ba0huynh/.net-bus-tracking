import { useNavigation } from "expo-router";
import { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { useScrollFooterVisibility } from "./scroll-footer-visibility.hook";
import type { ScrollVisibilityHookOptions } from "./scroll-visibility.hook";

export function useScrollHeaderVisibility({
	threshold = 150,
	topOffset = 20,
	bottomOffset = 24,
}: ScrollVisibilityHookOptions = {}) {
	const { onScroll, visible } = useScrollFooterVisibility({
		threshold,
		topOffset,
		bottomOffset,
	});
	const navigation = useNavigation();
	navigation.setOptions({
		headerShown: visible,
	});

	return { onScroll, visible };
}
