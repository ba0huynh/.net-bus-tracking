import React from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, View as RNView, StyleSheet } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { shadow } from "@/common/styles/shadow";
import { useKeyboard } from "@/hooks/contexts/keyboard.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import Text from "../ui/text";
import View from "../ui/view";

interface ConfirmModalProps {
	visible?: boolean;
	trigger?: React.ReactNode;
	title?: string;
	description?: string;
	confirmLabel?: string;
	cancelLabel?: string;
	variant?: "default" | "destructive";
	hideCancel?: boolean; // ← new
	onConfirm: () => void;
	onCancel?: () => void;
	/** Extra content under the description — a field to fill in, say. */
	children?: React.ReactNode;
}

export function ConfirmModal({
	visible,
	trigger,
	title = "",
	description = "",
	confirmLabel,
	cancelLabel,
	variant = "default",
	hideCancel = false, // ← new
	onConfirm,
	onCancel,
	children,
}: ConfirmModalProps) {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const { keyboardHeight } = useKeyboard();
	const resolvedConfirmLabel = confirmLabel ?? t("common.confirm");
	const resolvedCancelLabel = cancelLabel ?? t("common.cancel");
	const [internalVisible, setInternalVisible] = React.useState(false);

	const animatedWrapperStyle = useAnimatedStyle(() => ({
		transform: [{ translateY: -keyboardHeight.value / 2 }],
	}));

	const isControlled = visible !== undefined;
	const isOpen = isControlled ? visible : internalVisible;

	const handleOpen = () => setInternalVisible(true);

	const handleCancel = () => {
		if (hideCancel) return; // ← guard
		if (!isControlled) setInternalVisible(false);
		onCancel?.();
	};

	const handleConfirm = () => {
		if (!isControlled) setInternalVisible(false);
		onConfirm();
	};

	return (
		<>
			{!isControlled && trigger && (
				<Pressable onPress={handleOpen}>{trigger}</Pressable>
			)}

			<Modal
				visible={isOpen}
				transparent
				animationType="fade"
				onRequestClose={handleCancel} // no-op when hideCancel=true
				statusBarTranslucent
			>
				{/* Overlay tap is blocked when hideCancel=true */}
				{/* A Pressable backdrop rather than TouchableWithoutFeedback around a
            View: same behaviour, without react-native-web reading `child.ref`
            (a React 19 warning on web). */}
				<Pressable
					style={styles.overlay}
					onPress={handleCancel}
					disabled={hideCancel} // ← disables overlay tap
				/>

				{/* A plain View for the full-screen layer: an Animated.View's styles
            reach the page inline, where "box-none" is invalid CSS, so it
            caught every click and the backdrop never closed the dialog on the
            web. The keyboard nudge moves the dialog itself instead. */}
				<RNView style={styles.wrapper}>
					<Animated.View
						style={[
							styles.dialog,
							{ borderColor: colors.border, backgroundColor: colors.surface },
							animatedWrapperStyle,
						]}
					>
						<Text variant="subheading" style={styles.title}>
							{title}
						</Text>
						<Text variant="muted" style={styles.description}>
							{description}
						</Text>
						{/* Its own gap above the buttons, the one the description has:
                extra content otherwise sat right on top of them. */}
						{children ? <RNView style={styles.extra}>{children}</RNView> : null}

						<View surface="transparent" style={styles.footer}>
							{!hideCancel && ( // ← conditionally rendered
								<Pressable
									style={({ pressed }) => [
										styles.button,
										{
											backgroundColor: colors.surface,
											borderColor: colors.border,
											borderWidth: 1,
										},
										pressed && { backgroundColor: colors.border },
									]}
									onPress={handleCancel}
								>
									<Text style={{ color: colors.text }}>
										{resolvedCancelLabel}
									</Text>
								</Pressable>
							)}

							<Pressable
								style={({ pressed }) => [
									styles.button,
									{
										backgroundColor:
											variant === "destructive"
												? colors.danger
												: colors.primary,
									},
									pressed && { opacity: 0.8 },
								]}
								onPress={handleConfirm}
							>
								<Text style={styles.confirmLabelText}>
									{resolvedConfirmLabel}
								</Text>
							</Pressable>
						</View>
					</Animated.View>
				</RNView>
			</Modal>
		</>
	);
}

const styles = StyleSheet.create({
	overlay: {
		...StyleSheet.absoluteFill,
		// We still apply the semi-transparent black here as it's standard for backdrops
		backgroundColor: "rgba(0, 0, 0, 0.6)",
	},
	wrapper: {
		...StyleSheet.absoluteFill,
		// In the stylesheet, not inline: react-native-web only turns "box-none"
		// into working CSS for compiled styles. Inline it became invalid CSS, so
		// this layer caught every click and the backdrop behind never closed it.
		pointerEvents: "box-none",
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 24,
	},
	dialog: {
		width: "100%",
		// Phone-sized on every screen: on the web the window can be a desktop's
		// width, and a two-button question stretched across it read as a banner.
		maxWidth: 420,
		borderRadius: 16,
		padding: 24,
		borderWidth: 1,
		elevation: 12,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 8,
			opacity: 0.2,
			blur: 24,
		}),
	},
	title: {
		marginBottom: 8,
	},
	description: {
		lineHeight: 20,
		marginBottom: 24,
	},
	extra: {
		marginBottom: 24,
	},
	footer: {
		flexDirection: "row",
		gap: 12,
	},
	button: {
		flex: 1,
		height: 48,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
	},
	confirmLabelText: {
		fontSize: 15,
		fontWeight: "600",
		color: "#FFFFFF",
	},
});
