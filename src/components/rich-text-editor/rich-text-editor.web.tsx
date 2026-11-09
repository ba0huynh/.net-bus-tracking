import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet } from "react-native";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import { buildEditorDocument, toEditorHtml } from "./editor-document";
import {
	type ActiveFormats,
	type EditorCommand,
	type EditorToHost,
	type HostToEditor,
	WEB_MESSAGE_PREFIX,
} from "./editor-protocol";
import type { RichTextEditorProps } from "./rich-text-editor.types";

/**
 * The web build's rich-text field: the same page and messages as the phones'
 * (`rich-text-editor.tsx`), in a sandboxed iframe instead of a WebView.
 */
export default function RichTextEditor({
	value,
	onChange,
	placeholder = "",
	minHeight = 160,
}: RichTextEditorProps) {
	const { colors } = useTheme();
	const frame = useRef<HTMLIFrameElement>(null);
	const isReady = useRef(false);
	/** The last text the page is known to hold, so a change it made is not sent back to it. */
	const known = useRef(value);
	const latestValue = useRef(value);
	latestValue.current = value;
	const onChangeRef = useRef(onChange);
	onChangeRef.current = onChange;
	const [height, setHeight] = useState(minHeight);
	const [active, setActive] = useState<ActiveFormats>({});

	// Built once: a new srcDoc would reload the frame and lose the caret.
	const srcDoc = useMemo(
		() =>
			buildEditorDocument({
				html: toEditorHtml(value),
				placeholder,
				minHeight,
				colors: { text: colors.text, muted: colors.textMuted },
			}),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[],
	);

	const send = (message: HostToEditor) =>
		frame.current?.contentWindow?.postMessage(JSON.stringify(message), "*");

	useEffect(() => {
		function handle(event: MessageEvent) {
			if (event.source !== frame.current?.contentWindow) return;
			if (
				typeof event.data !== "string" ||
				!event.data.startsWith(WEB_MESSAGE_PREFIX)
			)
				return;
			let message: EditorToHost;
			try {
				message = JSON.parse(event.data.slice(WEB_MESSAGE_PREFIX.length));
			} catch {
				return;
			}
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
					onChangeRef.current(message.html);
					break;
				case "height":
					setHeight(Math.max(minHeight, message.value));
					break;
				case "state":
					setActive(message.active);
					break;
				case "wheel":
					scrollAncestorBy(frame.current, message.dx, message.dy);
					break;
			}
		}
		window.addEventListener("message", handle);
		return () => window.removeEventListener("message", handle);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	// A value that changed from outside (a reset, a job that finished loading).
	useEffect(() => {
		if (!isReady.current || value === known.current) return;
		known.current = value;
		send({ type: "set", html: toEditorHtml(value) });
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [value]);

	return (
		<View
			surface="transparent"
			style={[
				styles.container,
				{ backgroundColor: colors.surface, borderColor: colors.border },
			]}
		>
			<iframe
				ref={frame}
				srcDoc={srcDoc}
				title={placeholder || "Editor"}
				// Scripts only: the page cannot reach the app around it, and the app
				// cannot be reached from it except by message.
				sandbox="allow-scripts"
				scrolling="no"
				style={{ border: 0, width: "100%", height, display: "block" }}
			/>
		</View>
	);
}

/**
 * Scrolls the nearest scrollable box around the frame — the form — by what the
 * wheel moved inside it. Without this the page stops dead under the cursor.
 */
function scrollAncestorBy(el: HTMLElement | null, dx: number, dy: number) {
	let node = el?.parentElement ?? null;
	while (node) {
		const { overflowY } = getComputedStyle(node);
		if (
			(overflowY === "auto" || overflowY === "scroll") &&
			node.scrollHeight > node.clientHeight
		) {
			node.scrollBy({ left: dx, top: dy });
			return;
		}
		node = node.parentElement;
	}
	window.scrollBy({ left: dx, top: dy });
}

const styles = StyleSheet.create({
	container: {
		borderWidth: 1,
		borderRadius: 10,
		overflow: "hidden",
	},
});
