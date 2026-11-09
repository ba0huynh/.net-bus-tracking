import React, { type ReactNode, useRef, useState } from "react";
import type { ViewInstance } from "react-native";
import {
	type LayoutRectangle,
	Modal,
	Pressable,
	StyleSheet,
	useWindowDimensions,
	type View,
	type ViewStyle,
} from "react-native";
import { shadow } from "@/common/styles/shadow";
import { useTheme } from "@/hooks/contexts/theme.context";

// ── Types ─────────────────────────────────────────────────────────────────────

type Align = "start" | "center" | "end";
type Side = "top" | "bottom" | "left" | "right";

interface PopoverProps {
	children: ReactNode;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
}

interface PopoverContentProps {
	children: ReactNode;
	align?: Align;
	side?: Side;
	sideOffset?: number;
	style?: ViewStyle;
}

interface PopoverContextValue {
	open: boolean;
	setOpen: (open: boolean) => void;
	triggerLayout: LayoutRectangle | null;
	setTriggerLayout: (layout: LayoutRectangle) => void;
	triggerRef: React.RefObject<ViewInstance | null>;
}

// ── Context ───────────────────────────────────────────────────────────────────

const PopoverContext = React.createContext<PopoverContextValue>({
	open: false,
	setOpen: () => {},
	triggerLayout: null,
	setTriggerLayout: () => {},
	triggerRef: { current: null },
});

// ── Popover (Root) ────────────────────────────────────────────────────────────

const Popover = ({ children, open: openProp, onOpenChange }: PopoverProps) => {
	const [internalOpen, setInternalOpen] = useState(false);
	const [triggerLayout, setTriggerLayout] = useState<LayoutRectangle | null>(
		null,
	);
	const triggerRef = useRef<ViewInstance>(null);

	// Controlled if open prop is provided, otherwise uncontrolled
	const isControlled = openProp !== undefined;
	const open = isControlled ? openProp! : internalOpen;

	const setOpen = (value: boolean) => {
		if (!isControlled) setInternalOpen(value);
		onOpenChange?.(value);
	};

	return (
		<PopoverContext.Provider
			value={{ open, setOpen, triggerLayout, setTriggerLayout, triggerRef }}
		>
			{children}
		</PopoverContext.Provider>
	);
};

// ── PopoverTrigger ────────────────────────────────────────────────────────────

interface PopoverTriggerProps {
	children: ReactNode;
	style?: ViewStyle;
	/** What an icon-only trigger is, for screen readers. */
	accessibilityLabel?: string;
}

const PopoverTrigger = ({
	children,
	style,
	accessibilityLabel,
}: PopoverTriggerProps) => {
	const { setOpen, open, setTriggerLayout, triggerRef } =
		React.useContext(PopoverContext);

	const handlePress = () => {
		if (!triggerRef.current) return;

		const el = triggerRef.current as any;
		const onMeasured = (
			x: number,
			y: number,
			width: number,
			height: number,
		) => {
			if (width > 0 && height > 0) {
				setTriggerLayout({ x, y, width, height });
				// Defer opening until the touch is released so UIKit does not cancel mid-touch
				setTimeout(() => {
					setOpen(!open);
				}, 32);
			}
		};

		if (typeof el.measureInWindow === "function") {
			el.measureInWindow(onMeasured);
		} else if (typeof el.getBoundingClientRect === "function") {
			const rect = el.getBoundingClientRect();
			onMeasured(rect.left, rect.top, rect.width, rect.height);
		}
	};

	return (
		<Pressable
			ref={triggerRef}
			onPress={handlePress}
			style={style}
			accessibilityRole={accessibilityLabel ? "button" : undefined}
			accessibilityLabel={accessibilityLabel}
		>
			{children}
		</Pressable>
	);
};

// ── PopoverContent ────────────────────────────────────────────────────────────

const PopoverContent = ({
	children,
	align = "center",
	side = "bottom",
	sideOffset = 4,
	style,
}: PopoverContentProps) => {
	const { open, setOpen, triggerLayout } = React.useContext(PopoverContext);
	const { colors } = useTheme();
	const { width: windowWidth, height: windowHeight } = useWindowDimensions();
	const [contentSize, setContentSize] = useState({ width: 0, height: 0 });

	if (!open || !triggerLayout) return null;

	const getPosition = (): ViewStyle => {
		const { x, y, width, height } = triggerLayout;

		// Use default width if contentSize not measured yet (matches styles.content.width)
		const DEFAULT_CONTENT_WIDTH = 288;
		const DEFAULT_CONTENT_HEIGHT = 100;
		const contentWidth =
			contentSize.width ||
			(typeof style?.width === "number" ? style.width : DEFAULT_CONTENT_WIDTH);
		const contentHeight =
			contentSize.height ||
			(typeof style?.height === "number"
				? style.height
				: DEFAULT_CONTENT_HEIGHT);

		let top: number | undefined;

		if (side === "bottom") top = y + height + sideOffset;
		if (side === "top") top = y - contentHeight - sideOffset;
		if (side === "left" || side === "right")
			top = y + height / 2 - contentHeight / 2;

		let left: number | undefined;

		if (side === "left") left = x - contentWidth - sideOffset;
		if (side === "right") left = x + width + sideOffset;

		if (side === "bottom" || side === "top") {
			if (align === "start") left = x;
			if (align === "center") left = x + width / 2 - contentWidth / 2;
			if (align === "end") left = x + width - contentWidth;
		}

		// Keep popover safely within screen bounds
		const PADDING = 8;
		if (left !== undefined) {
			const maxLeft = Math.max(PADDING, windowWidth - contentWidth - PADDING);
			left = Math.max(PADDING, Math.min(left, maxLeft));
		}
		if (top !== undefined) {
			const maxTop = Math.max(PADDING, windowHeight - contentHeight - PADDING);
			top = Math.max(PADDING, Math.min(top, maxTop));
		}

		return { top, left };
	};

	return (
		<Modal
			transparent
			visible={open}
			animationType="fade"
			onRequestClose={() => setOpen(false)}
		>
			<Pressable
				style={StyleSheet.absoluteFill}
				onPress={() => setOpen(false)}
			/>
			<Pressable
				style={[
					styles.content,
					{ backgroundColor: colors.background, borderColor: colors.border },
					getPosition(),
					style,
				]}
				onLayout={(e) => {
					const { width, height } = e.nativeEvent.layout;
					if (width > 0 && height > 0) {
						setContentSize({ width, height });
					}
				}}
				onPress={(e) => e.stopPropagation?.()}
			>
				{children}
			</Pressable>
		</Modal>
	);
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
	content: {
		position: "absolute",
		width: 288,
		borderRadius: 8,
		borderWidth: 1,
		padding: 16,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 4,
			opacity: 0.12,
			blur: 8,
			elevation: 8,
		}),
		zIndex: 50,
	},
});

// ── Exports ───────────────────────────────────────────────────────────────────

export { Popover, PopoverContent, PopoverTrigger };
