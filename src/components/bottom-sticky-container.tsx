import type React from "react";
import { useEffect, useState } from "react";
import { type LayoutChangeEvent, StyleSheet } from "react-native";
import Animated, {
	useAnimatedStyle,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeyboard } from "@/hooks/contexts/keyboard.context";
import usePlatform from "@/hooks/platform.hook";

interface Props {
	children: React.ReactNode;
	onHeightChange?: (height: number) => void;
	visible?: boolean;
	handlePadding?: boolean;
	/**
	 * Whether it rides up on top of the keyboard on iOS (the default). Off for a
	 * form where the keyboard is for writing at length — the job description —
	 * and a bar sitting on the keyboard only eats the room left to see the text.
	 */
	liftWithKeyboard?: boolean;
}

const BottomStickyContainer = ({
	children,
	onHeightChange,
	visible = true,
	handlePadding = true,
	liftWithKeyboard = true,
}: Props) => {
	const [footerHeight, setFooterHeight] = useState(0);
	const insets = useSafeAreaInsets();
	const { keyboardHeight } = useKeyboard();
	const { isIOS } = usePlatform();

	// 0 = hidden, 1 = visible
	const progress = useSharedValue(visible ? 1 : 0);

	useEffect(() => {
		progress.value = withTiming(visible ? 1 : 0, { duration: 250 });
	}, [visible, progress]);

	const totalHeight = footerHeight + insets.bottom;

	const onLayout = (event: LayoutChangeEvent) => {
		const { height } = event.nativeEvent.layout;
		const contentHeight = height - insets.bottom;
		if (contentHeight !== footerHeight) {
			setFooterHeight(contentHeight);
			onHeightChange?.(height);
		}
	};

	const spacerStyle = useAnimatedStyle(() => ({
		height: progress.value * totalHeight,
	}));

	/**
	 * Slides down when hidden, and up out of the keyboard's way when it opens.
	 *
	 * The keyboard lift is iOS-only: Android pans the whole window instead
	 * (`softwareKeyboardLayoutMode: "pan"` in app.config.ts), so moving the
	 * footer as well would push it twice as far.
	 *
	 * Minus the bottom inset, because the keyboard already covers the home
	 * indicator — counting it at both ends leaves an indicator-high gap between
	 * the buttons and the keyboard.
	 */
	const footerStyle = useAnimatedStyle(() => {
		const keyboardLift =
			isIOS && liftWithKeyboard
				? Math.max(keyboardHeight.value - insets.bottom, 0)
				: 0;
		return {
			transform: [
				{ translateY: (1 - progress.value) * totalHeight - keyboardLift },
			],
		};
	});

	return (
		<>
			{handlePadding && <Animated.View style={spacerStyle} />}

			<Animated.View
				style={[
					styles.footer,
					{ paddingBottom: insets.bottom + 16 },
					footerStyle,
				]}
				onLayout={onLayout}
			>
				{children}
			</Animated.View>
		</>
	);
};

const styles = StyleSheet.create({
	footer: {
		position: "absolute",
		bottom: 0,
		left: 0,
		right: 0,
		backgroundColor: "#fff",
		padding: 16,
		borderTopWidth: 1,
		borderTopColor: "#eee",
	},
});

export default BottomStickyContainer;
