import {
	type ComponentType,
	type Ref,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import type { ViewInstance } from "react-native";
import {
	Keyboard,
	View as NativeView,
	Platform,
	StyleSheet,
} from "react-native";
import {
	WebView,
	type WebViewMessageEvent,
	type WebViewProps,
} from "react-native-webview";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import { buildEditorDocument, toEditorHtml } from "./editor-document";
import type {
	ActiveFormats,
	EditorCommand,
	EditorToHost,
	HostToEditor,
} from "./editor-protocol";
import type { RichTextEditorProps } from "./rich-text-editor.types";

/**
 * `WebView` with its props typed again. The typings in react-native-webview
 * 14.0.1 still import `NativeMethodsMixin`, which React Native 0.88's strict
 * TypeScript API removed, so `ref` and `onMessage` stop type-checking there.
 * Only the types are off; drop this once the library catches up.
 */
const TypedWebView = WebView as unknown as ComponentType<
	Omit<WebViewProps, "onMessage"> & {
		ref?: Ref<WebView>;
		onMessage?: (event: WebViewMessageEvent) => void;
	}
>;

/**
 * A rich-text field on the phones: formatting buttons over a small web page
 * (`editor-document.ts`) in a WebView. The web build has its own, in an iframe —
 * `rich-text-editor.web.tsx` — sharing the same page and messages.
 */
export default function RichTextEditor({
	value,
	onChange,
	placeholder = "",
	minHeight = 160,
	host,
}: RichTextEditorProps) {
	const { colors } = useTheme();
	const webView = useRef<WebView>(null);
	const container = useRef<ViewInstance>(null);
	/**
	 * A plain view around the WebView, for measuring where the page is on screen.
	 * The WebView's own ref only has its commands (postMessage, reload, …) — no
	 * measureInWindow — and calling it there crashed the app.
	 */
	const pageBox = useRef<ViewInstance>(null);
	/** The caret's line in the page while it has focus, px from the page's top. */
	const caret = useRef<{ top: number; bottom: number } | null>(null);
	const isReady = useRef(false);
	/** The last text the page is known to hold, so a change it made is not sent back to it. */
	const known = useRef(value);
	const [height, setHeight] = useState(minHeight);
	const [active, setActive] = useState<ActiveFormats>({});
	const latestValue = useRef(value);
	latestValue.current = value;

	// Built once: a new source would reload the page and lose the caret. The
	// colours are the ones of the moment it opened.
	const source = useMemo(
		() => ({
			html: buildEditorDocument({
				html: toEditorHtml(value),
				placeholder,
				minHeight,
				colors: { text: colors.text, muted: colors.textMuted },
			}),
		}),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[],
	);

	const send = (message: HostToEditor) =>
		webView.current?.postMessage(JSON.stringify(message));

	/**
	 * Scrolls the screen just enough to lift the caret's line clear of the
	 * keyboard, and not at all when it already is.
	 *
	 * iOS only: Android pans the window to the focused WebView itself
	 * (softwareKeyboardLayoutMode "pan"), and scrolling as well would overshoot.
	 * Runs again when the keyboard finishes opening, since on first focus it is
	 * not up yet and there is nothing to measure against.
	 */
	function keepCaretVisible(gap = 48) {
		if (Platform.OS !== "ios" || !host || !focusedRef.current) return;
		const keyboardTop = keyboardTopRef.current;
		const box = pageBox.current;
		if (keyboardTop == null || !box) return;
		// Before the page has said where the caret is, keep the first lines in view.
		const line = caret.current ?? { top: 0, bottom: 72 };
		box.measureInWindow((_x, measuredY) => {
			// Mid-scroll the page has not reached where it is going: judge it there.
			const y = measuredY - host.pending();
			const caretBottom = y + line.bottom + gap;
			if (__DEV__) {
				console.log("[rich-text-editor] caret", {
					pageTop: y,
					line,
					keyboardTop,
					caretBottom,
				});
			}
			if (caretBottom > keyboardTop) host.scrollBy(caretBottom - keyboardTop);
			// A caret scrolled off the top (a long text) comes back into view too.
			else if (y + line.top < 48) host.scrollBy(y + line.top - 48);
		});
	}

	/**
	 * Where the keyboard's top edge is on screen while it is open, from the
	 * keyboard events themselves. Listened to from the start, not only once the
	 * focus message has gone through a render: on the first tap the keyboard can
	 * finish opening before that, and its "shown" event was then missed.
	 */
	const keyboardTopRef = useRef<number | null>(null);
	const focusedRef = useRef(false);
	useEffect(() => {
		if (Platform.OS !== "ios") return;
		const onShown = (event: { endCoordinates: { screenY: number } }) => {
			keyboardTopRef.current = event.endCoordinates.screenY;
			try {
				keepCaretVisible();
			} catch (error) {
				console.warn("Rich text editor caret check failed", error);
			}
		};
		// "Will" fires as the keyboard starts to slide up, with the position it will
		// end at — so the screen scrolls along with it. "Did" fires only once it has
		// finished, a beat later, and is kept for a keyboard that changes size
		// (suggestions bar, another input language).
		const willShow = Keyboard.addListener("keyboardWillShow", onShown);
		const didShow = Keyboard.addListener("keyboardDidShow", onShown);
		const hidden = Keyboard.addListener("keyboardWillHide", () => {
			keyboardTopRef.current = null;
		});
		return () => {
			willShow.remove();
			didShow.remove();
			hidden.remove();
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	// While focused: be the host's active editor, so a tap elsewhere blurs it.
	const [focused, setFocused] = useState(false);
	useEffect(() => {
		if (!focused || !host) return;
		const entry = {
			// Only the page: blurring it closes its keyboard. Keyboard.dismiss() here
			// would also close the keyboard of a native field this tap just focused.
			blur: () => send({ type: "blur" }),
			contains: (pageX: number, pageY: number) =>
				new Promise<boolean>((resolve) => {
					const box = container.current;
					if (!box) return resolve(false);
					box.measureInWindow((x, y, w, h) =>
						resolve(
							pageX >= x && pageX <= x + w && pageY >= y && pageY <= y + h,
						),
					);
				}),
		};
		host.active = entry;
		return () => {
			if (host.active === entry) host.active = null;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [focused, host]);

	// A value that changed from outside (a reset, a job that finished loading).
	useEffect(() => {
		if (!isReady.current || value === known.current) return;
		known.current = value;
		send({ type: "set", html: toEditorHtml(value) });
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [value]);

	function handleMessage(event: WebViewMessageEvent) {
		let message: EditorToHost;
		try {
			message = JSON.parse(event.nativeEvent.data);
		} catch {
			return;
		}
		// An error here would close the app in a release build: a field that
		// misbehaves is better than a crash.
		try {
			applyMessage(message);
		} catch (error) {
			console.warn("Rich text editor message failed", message.type, error);
		}
	}

	function applyMessage(message: EditorToHost) {
		switch (message.type) {
			case "ready":
				isReady.current = true;
				if (latestValue.current !== known.current) {
					known.current = latestValue.current;
					send({ type: "set", html: toEditorHtml(latestValue.current) });
				}
				break;
			case "change":
				known.current = message.html;
				onChange(message.html);
				break;
			case "height":
				setHeight(Math.max(minHeight, message.value));
				break;
			case "state":
				setActive(message.active);
				break;
			case "focus":
				focusedRef.current = true;
				setFocused(true);
				// When the keyboard is already open (moving here from another field)
				// no "shown" event follows, so check now.
				keepCaretVisible();
				break;
			case "blur":
				focusedRef.current = false;
				setFocused(false);
				caret.current = null;
				break;
			case "caret": {
				const previous = caret.current;
				caret.current = { top: message.top, bottom: message.bottom };
				// After the first focus, the screen follows the caret line by line: a line
				// added scrolls down by its height, a line removed scrolls back up, whether
				// or not the caret was near the keyboard. A big jump (a tap far away) is
				// not a line change, so it only gets the "keep it visible" check.
				const delta = previous ? message.bottom - previous.bottom : 0;
				if (
					Platform.OS === "ios" &&
					host &&
					Math.abs(delta) >= 10 &&
					Math.abs(delta) <= 60
				) {
					host.scrollBy(delta);
				} else {
					keepCaretVisible();
				}
				break;
			}
		}
	}

	return (
		<View
			ref={container}
			surface="transparent"
			style={[
				styles.container,
				{ backgroundColor: colors.surface, borderColor: colors.border },
			]}
		>
			<NativeView ref={pageBox} collapsable={false}>
				<TypedWebView
					ref={webView}
					originWhitelist={["*"]}
					source={source}
					onMessage={handleMessage}
					// It grows with the text and the form around it scrolls, so it never
					// scrolls inside itself.
					scrollEnabled={false}
					bounces={false}
					overScrollMode="never"
					showsVerticalScrollIndicator={false}
					hideKeyboardAccessoryView
					keyboardDisplayRequiresUserAction={false}
					automaticallyAdjustContentInsets={false}
					style={[styles.webView, { height, backgroundColor: "transparent" }]}
				/>
			</NativeView>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		borderWidth: 1,
		borderRadius: 10,
		overflow: "hidden",
	},
	webView: { width: "100%" },
});
