import { BREAKPOINTS } from "@/hooks/responsive.hook";
import type { ReactNode } from "react";
import {
	Modal,
	Pressable,
	StyleSheet,
	useWindowDimensions,
	View,
} from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { shadow } from "@/common/styles/shadow";
import { useKeyboard } from "@/hooks/contexts/keyboard.context";
import { useTheme } from "@/hooks/contexts/theme.context";

type ModalMode = "bottom-sheet" | "fullscreen" | "popup";

/**
 * From this width up the window is a tablet's or a desktop's, and a sheet
 * rising from the bottom edge stops making sense: there is no thumb down
 * there, and a narrow panel stuck to the foot of a wide page reads as
 * something that slid half off it.
 */
const WIDE_WINDOW = BREAKPOINTS.desktop;

interface ModalUIProps {
	visible: boolean;
	onVisibleChange: (visible: boolean) => void;
	children: ReactNode;
	mode?: ModalMode;
	disableSafeArea?: boolean;
}

const ModalUI = ({
	visible,
	onVisibleChange,
	children,
	mode = "bottom-sheet",
	disableSafeArea = false,
}: ModalUIProps) => {
	const safeAreaInsets = useSafeAreaInsets();
	const { keyboardHeight } = useKeyboard();
	const { colors } = useTheme();
	const styles = createStyles(colors);
	const isWide = useWindowDimensions().width >= WIDE_WINDOW;

	const bottomSheetAnimatedStyle = useAnimatedStyle(() => ({
		transform: [{ translateY: -keyboardHeight.value }],
	}));

	const popupAnimatedStyle = useAnimatedStyle(() => ({
		transform: [{ translateY: -keyboardHeight.value / 2 }],
	}));

	return (
		<Modal
			visible={visible}
			transparent
			animationType="fade"
			onRequestClose={() => onVisibleChange(false)}
			statusBarTranslucent
		>
			{/* ── Bottom Sheet ──────────────────────────────────────────── */}
			{mode === "bottom-sheet" && (
				<>
					<View style={styles.overlay}>
						<Pressable
							style={{ flex: 1 }}
							onPress={() => onVisibleChange(false)}
						/>
					</View>
					{/* On a wide window the sheet is a dialog in the middle of it */}
					<View style={[styles.sheetDock, isWide && styles.sheetDockWide]}>
						<Animated.View
							style={[
								styles.bottomSheet,
								isWide && styles.bottomSheetWide,
								{ paddingBottom: safeAreaInsets.bottom },
								bottomSheetAnimatedStyle, // ← lifts sheet up with keyboard
							]}
						>
							<View>{children}</View>
						</Animated.View>
					</View>
				</>
			)}

			{/* ── Fullscreen ────────────────────────────────────────────── */}
			{mode === "fullscreen" && (
				<View
					style={[
						styles.fullscreen,
						!disableSafeArea && { paddingTop: safeAreaInsets.top },
					]}
				>
					{children}
				</View>
			)}

			{/* ── Center Popup ──────────────────────────────────────────── */}
			{mode === "popup" && (
				<>
					<View style={styles.overlay}>
						<Pressable
							style={{ flex: 1 }}
							onPress={() => onVisibleChange(false)}
						/>
					</View>
					{/* A plain View for the full-screen layer: it must let clicks
              through to the backdrop, and react-native-web only honours
              "box-none" from a compiled style — an Animated.View's styles
              reach the page inline, where it is invalid CSS, so the layer
              caught every click and the popup never closed on the web. The
              keyboard nudge moves the popup itself instead. */}
					<View style={styles.popupWrapper}>
						<Animated.View style={[styles.popup, popupAnimatedStyle]}>
							{children}
						</Animated.View>
					</View>
				</>
			)}
		</Modal>
	);
};

export default ModalUI;

const createStyles = (colors: {
	background: string;
	surface: string;
	textMuted: string;
}) =>
	StyleSheet.create({
		overlay: {
			...StyleSheet.absoluteFill,
			backgroundColor: "rgba(0, 0, 0, 0.5)",
		},
		sheetDock: {
			position: "absolute",
			bottom: 0,
			left: 0,
			right: 0,
			top: 0,
			alignItems: "center",
			justifyContent: "flex-end",
			// In the stylesheet, not inline: react-native-web only turns "box-none"
			// into working CSS for compiled styles. Inline it became invalid CSS, so
			// this layer caught every click and the backdrop behind never closed it.
			pointerEvents: "box-none",
		},
		bottomSheet: {
			width: "100%",
			// A phone's width at most: on the web the window can be a desktop's,
			// and a sheet spanning all of it put its content miles apart.
			maxWidth: 560,
			maxHeight: "90%",
			backgroundColor: colors.background,
			borderTopLeftRadius: 24,
			borderTopRightRadius: 24,
			...shadow({
				color: "#000",
				offsetX: 0,
				offsetY: -4,
				opacity: 0.15,
				blur: 12,
				elevation: 10,
			}),
		},
		sheetDockWide: {
			justifyContent: "center",
			padding: 24,
		},
		bottomSheetWide: {
			// Every corner, and its content kept inside them.
			borderRadius: 24,
			overflow: "hidden",
		},
		fullscreen: {
			flex: 1,
			backgroundColor: colors.background,
		},
		popupWrapper: {
			...StyleSheet.absoluteFill,
			pointerEvents: "box-none",
			alignItems: "center",
			justifyContent: "center",
			paddingHorizontal: 24,
		},
		popup: {
			width: "100%",
			// Same reason as the sheet: a dialog, not a full-width banner.
			maxWidth: 480,
			backgroundColor: colors.surface,
			borderRadius: 20,
			padding: 24,
			...shadow({
				color: "#000",
				offsetX: 0,
				offsetY: 8,
				opacity: 0.2,
				blur: 24,
				elevation: 12,
			}),
		},
	});
