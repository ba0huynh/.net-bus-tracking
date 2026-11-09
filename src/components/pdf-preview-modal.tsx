import * as FileSystem from "expo-file-system/legacy";
import * as IntentLauncher from "expo-intent-launcher";
import { ChevronLeft, Download } from "lucide-react-native";
import { type ComponentType, useEffect, useRef, useState } from "react";
import {
	ActivityIndicator,
	Modal,
	Platform,
	Pressable,
	StyleSheet,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewProps } from "react-native-webview";
import { downloadFileWithToast } from "@/common/functions/download-file";
import Text from "@/components/ui/text";
import useTranslate from "@/hooks/translate.hook";

/** Typed again — see `TypedWebView` in rich-text-editor.tsx for why. */
const TypedWebView = WebView as unknown as ComponentType<WebViewProps>;

const isRemote = (uri: string) => /^https?:\/\//i.test(uri);

/**
 * What the WebView loads. iOS renders a PDF itself; Android's WebView cannot
 * draw one at all, so a stored file goes through Google's viewer, which only
 * needs the public url.
 */
const viewerUrl = (uri: string) =>
	Platform.OS === "android"
		? `https://docs.google.com/gview?embedded=1&url=${encodeURIComponent(uri)}`
		: uri;

/**
 * Shows a PDF full screen: a stored url, or a file just picked on this device.
 *
 * A picked file on Android has no url for the viewer, so it opens in whatever
 * app the phone reads PDFs with, and the modal closes straight away.
 */
export default function PdfPreviewModal({
	uri,
	onClose,
	canDownload = false,
}: {
	uri: string | null;
	onClose: () => void;
	/** Offers a download button — for stored files the viewer may keep. */
	canDownload?: boolean;
}) {
	const insets = useSafeAreaInsets();
	const { t } = useTranslate("comp:fieldUpload.");
	const [status, setStatus] = useState<"loading" | "ready" | "error">(
		"loading",
	);
	const [isDownloading, setIsDownloading] = useState(false);

	const opensOutside = !!uri && Platform.OS === "android" && !isRemote(uri);
	// Read through a ref: callers pass an inline function, which would re-run
	// the effect below on every render and open the file twice.
	const onCloseRef = useRef(onClose);
	onCloseRef.current = onClose;

	useEffect(() => {
		setStatus("loading");
		if (!uri || !opensOutside) return;
		(async () => {
			try {
				const contentUri = await FileSystem.getContentUriAsync(uri);
				await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
					data: contentUri,
					flags: 1,
					type: "application/pdf",
				});
			} catch (error) {
				console.error("could not open the PDF", error);
			}
			onCloseRef.current();
		})();
	}, [uri, opensOutside]);

	if (opensOutside) return null;

	const download = async () => {
		if (!uri || isDownloading) return;
		setIsDownloading(true);
		await downloadFileWithToast(uri, "pdf");
		setIsDownloading(false);
	};

	return (
		<Modal
			visible={!!uri}
			animationType="slide"
			onRequestClose={onClose}
			statusBarTranslucent
		>
			<View style={styles.screen}>
				<View style={[styles.header, { paddingTop: insets.top + 6 }]}>
					<Pressable onPress={onClose} hitSlop={12} style={styles.side}>
						<ChevronLeft size={26} color="#111827" />
					</Pressable>
					<Text style={styles.title} numberOfLines={1}>
						{t("pdfPreviewTitle")}
					</Text>
					{canDownload && uri && isRemote(uri) ? (
						<Pressable
							onPress={download}
							hitSlop={12}
							style={[styles.side, styles.sideEnd]}
							accessibilityLabel={t("download")}
						>
							{isDownloading ? (
								<ActivityIndicator size="small" />
							) : (
								<Download size={22} color="#111827" />
							)}
						</Pressable>
					) : (
						<View style={styles.side} />
					)}
				</View>

				<View style={styles.body}>
					{uri && (
						<TypedWebView
							key={uri}
							source={{ uri: viewerUrl(uri) }}
							originWhitelist={["*"]}
							allowFileAccess
							allowingReadAccessToURL={uri}
							onLoadEnd={() => setStatus((s) => (s === "error" ? s : "ready"))}
							onError={() => setStatus("error")}
							onHttpError={() => setStatus("error")}
							style={styles.webView}
						/>
					)}
					{status === "loading" && (
						<View style={styles.overlay} pointerEvents="none">
							<ActivityIndicator size="large" />
						</View>
					)}
					{status === "error" && (
						<View style={styles.overlay}>
							<Text style={styles.error}>{t("pdfLoadFailed")}</Text>
						</View>
					)}
				</View>
			</View>
		</Modal>
	);
}

const styles = StyleSheet.create({
	screen: { flex: 1, backgroundColor: "#fff" },
	header: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 8,
		paddingBottom: 10,
		borderBottomWidth: 1,
		borderBottomColor: "#eee",
	},
	side: { width: 40, height: 36, justifyContent: "center" },
	sideEnd: { alignItems: "flex-end" },
	title: {
		flex: 1,
		textAlign: "center",
		fontSize: 16,
		fontWeight: "600",
	},
	body: { flex: 1 },
	webView: { flex: 1 },
	overlay: {
		...StyleSheet.absoluteFill,
		alignItems: "center",
		justifyContent: "center",
	},
	error: { textAlign: "center", paddingHorizontal: 32, fontSize: 15 },
});
