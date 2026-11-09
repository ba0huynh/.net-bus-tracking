import type { ReactNode } from "react";
import {
	Modal,
	Pressable,
	StyleSheet,
	useWindowDimensions,
} from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { shadow } from "@/common/styles/shadow";
import { useKeyboard } from "@/hooks/contexts/keyboard.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import { BREAKPOINTS } from "@/hooks/responsive.hook";
import View from "./ui/view";

/** From this width (desktop web, tablets) the sheet is a centred dialog. Same as ModalUI. */
const WIDE_WINDOW = BREAKPOINTS.desktop;

type Props = {
	children: ReactNode;
	visible: boolean;
	onDismiss: () => void;
};
export default function BottomSheet({ children, visible, onDismiss }: Props) {
	const { keyboardHeight } = useKeyboard();
	const safeAreaInsets = useSafeAreaInsets();
	const { colors } = useTheme();
	const isWide = useWindowDimensions().width >= WIDE_WINDOW;

	// The sheet is anchored to bottom: 0, so growing its bottom padding pushes
	// the content clear of the keyboard while its background still covers the
	// gap behind it. Math.max, not a negative value: Yoga ignores negative
	// padding, which is why the sheet never moved.
	const bottomSheetAnimatedStyle = useAnimatedStyle(() => ({
		// On a wide window there is no home indicator to clear, but the dialog
		// still wants the same air below its content as above it.
		paddingBottom: Math.max(
			keyboardHeight.value,
			isWide ? 16 : safeAreaInsets.bottom,
		),
	}));

	return (
		<Modal
			transparent
			onRequestClose={onDismiss}
			visible={visible}
			animationType="fade"
			statusBarTranslucent
		>
			{/* A Pressable, not a ghost Button: the button's pressed state paints
            colors.primarySubtle, and on a full-screen backdrop that flashed the
            whole screen near-white on the tap that dismisses the sheet. */}
			<Pressable style={styles.overlay} onPress={onDismiss} />
			{/* A phone: docked to the bottom edge. A wide window: a dialog in the
            middle, every corner rounded — pinned to the bottom of a desktop
            screen it read as a panel that had slipped off the page. */}
			<View
				surface="transparent"
				style={[styles.dock, isWide && styles.dockWide]}
			>
				<Animated.View
					style={[
						styles.bottomSheet,
						isWide && styles.bottomSheetWide,
						{ backgroundColor: colors.background },
						bottomSheetAnimatedStyle,
					]}
				>
					<View>{children}</View>
				</Animated.View>
			</View>
		</Modal>
	);
}

const styles = StyleSheet.create({
	overlay: {
		...StyleSheet.absoluteFill,
		backgroundColor: "rgba(0, 0, 0, 0.5)",
	},
	dock: {
		...StyleSheet.absoluteFill,
		// In the stylesheet, not inline: react-native-web only turns "box-none"
		// into working CSS for compiled styles. Inline it became invalid CSS, so
		// this layer caught every click and the backdrop behind never closed it.
		pointerEvents: "box-none",
		alignItems: "center",
		justifyContent: "flex-end",
	},
	dockWide: {
		justifyContent: "center",
		padding: 24,
	},
	bottomSheetWide: {
		borderRadius: 24,
	},
	bottomSheet: {
		width: "100%",
		// A phone's width at most: on the web the window can be a desktop's,
		// and a sheet spanning all of it put its content miles apart.
		maxWidth: 560,
		maxHeight: "90%",
		borderTopLeftRadius: 24,
		borderTopRightRadius: 24,
		// Without this the corners were rounded but never looked it: the
		// content sits on its own opaque background, and a square child paints
		// straight over the curve. Clipping here rather than asking every sheet
		// to round its own top means they all get it for free.
		overflow: "hidden",
		// A little air above the content, so the first row does not start hard
		// against the curve. Sheets add their own padding on top of this.
		paddingTop: 12,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: -4,
			opacity: 0.15,
			blur: 12,
			elevation: 10,
		}),
	},
});
