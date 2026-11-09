import { useEffect, useRef } from "react";

/**
 * The web build: the browser already reads PDFs, so the file opens in a new
 * tab, where it can be downloaded too. No WebView here (react-native-webview
 * has no web implementation).
 */
export default function PdfPreviewModal({
	uri,
	onClose,
}: {
	uri: string | null;
	onClose: () => void;
	canDownload?: boolean;
}) {
	// A ref, so an inline `onClose` does not open the tab again on each render.
	const onCloseRef = useRef(onClose);
	onCloseRef.current = onClose;
	useEffect(() => {
		if (!uri) return;
		window.open(uri, "_blank", "noopener");
		onCloseRef.current();
	}, [uri]);
	return null;
}
