import { useMemo, useRef } from "react";
import type {
	GestureResponderEvent,
	NativeScrollEvent,
	NativeSyntheticEvent,
	ScrollView,
	ScrollViewInstance,
} from "react-native";
/**
 * What the editor needs from the scrolling screen it sits in.
 *
 * The editor is a WebView, so React Native does not count it as a text field:
 * the ScrollView neither scrolls it clear of the keyboard nor blurs it when the
 * person taps elsewhere — both only happen for a native `TextInput`. The screen
 * hands this to the editor and spreads `scrollViewProps` on its ScrollView, and
 * the editor does both itself.
 */
export type RichTextEditorHost = {
	/** Scrolls the screen by this many px (down is positive). */
	scrollBy: (dy: number) => void;
	/** How far an animated scroll still has to go (px, signed); 0 when idle. */
	pending: () => number;
	/** Set by the editor while it has focus; cleared when it loses it. */
	active: ActiveEditor | null;
};

type ActiveEditor = {
	/** Whether a point on the screen is inside the editor (toolbar included). */
	contains: (pageX: number, pageY: number) => Promise<boolean>;
	blur: () => void;
};

/** Finger travel past this is a scroll, not a tap. */
const TAP_SLOP = 10;

export function useRichTextEditorHost() {
	const scrollRef = useRef<ScrollViewInstance>(null);
	const offset = useRef(0);
	/** Where the running scroll animation is heading, so quick requests add up instead of restarting from mid-way. */
	const target = useRef<number | null>(null);
	const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
	const touchStart = useRef<{ x: number; y: number } | null>(null);

	return useMemo(() => {
		const host: RichTextEditorHost = {
			active: null,
			pending: () =>
				target.current == null ? 0 : target.current - offset.current,
			scrollBy: (dy) => {
				const y = Math.max(0, (target.current ?? offset.current) + dy);
				target.current = y;
				if (settle.current) clearTimeout(settle.current);
				// The target may be past the end of the content and never be reached.
				settle.current = setTimeout(() => (target.current = null), 400);
				if (__DEV__)
					console.log("[rich-text-editor] scroll", {
						from: offset.current,
						by: dy,
						to: y,
					});
				scrollRef.current?.scrollTo({ y, animated: true });
			},
		};

		const scrollViewProps = {
			ref: scrollRef,
			scrollEventThrottle: 16,
			onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
				offset.current = event.nativeEvent.contentOffset.y;
				if (
					target.current != null &&
					Math.abs(target.current - offset.current) < 1
				)
					target.current = null;
			},
			onTouchStart: (event: GestureResponderEvent) => {
				touchStart.current = {
					x: event.nativeEvent.pageX,
					y: event.nativeEvent.pageY,
				};
			},
			// A tap anywhere outside a focused editor blurs it, which closes the
			// keyboard — what the ScrollView already does for a native field.
			onTouchEnd: (event: GestureResponderEvent) => {
				const start = touchStart.current;
				touchStart.current = null;
				const editor = host.active;
				if (!start || !editor) return;
				const { pageX, pageY } = event.nativeEvent;
				if (
					Math.abs(pageX - start.x) > TAP_SLOP ||
					Math.abs(pageY - start.y) > TAP_SLOP
				)
					return;
				editor.contains(pageX, pageY).then((inside) => {
					if (!inside && host.active === editor) editor.blur();
				});
			},
		};

		return { host, scrollViewProps };
	}, []);
}
