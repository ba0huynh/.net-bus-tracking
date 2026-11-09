import { ChevronLeft } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
	ActivityIndicator,
	Modal,
	Pressable,
	StyleSheet,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/text";
import useTranslate from "@/hooks/translate.hook";

/**
 * expo-video, if this build has it.
 *
 * It is a native module, so it only exists in binaries built after it was
 * added. Importing it statically would throw "Cannot find native module
 * 'ExpoVideo'" the moment this file loads on an older dev build — taking the
 * whole application form down with it, not just the preview. Requiring it
 * here instead lets the preview say what is missing while everything else
 * keeps working.
 */
let ExpoVideo: typeof import("expo-video") | null = null;
try {
	ExpoVideo = require("expo-video");
} catch {
	ExpoVideo = null;
}

/** Plays a clip full screen — a local file just picked, or a stored url. */
export default function VideoPreviewModal({
	uri,
	onClose,
}: {
	uri: string | null;
	onClose: () => void;
}) {
	const insets = useSafeAreaInsets();
	const { t } = useTranslate("comp:fieldUpload.");

	return (
		<Modal
			visible={!!uri}
			transparent
			animationType="fade"
			onRequestClose={onClose}
			statusBarTranslucent
		>
			<View style={styles.screen}>
				{/* A header of its own rather than a button floating on the clip: the
            overlay sat on top of the video and the native controls, covering
            part of the picture. Padded by the top inset because the modal is
            statusBarTranslucent and would otherwise run under the notch. */}
				<View style={[styles.header, { paddingTop: insets.top + 6 }]}>
					<Pressable onPress={onClose} hitSlop={12} style={styles.back}>
						<ChevronLeft size={26} color="#fff" />
					</Pressable>
					<Text style={styles.title} numberOfLines={1}>
						{t("previewTitle")}
					</Text>
					{/* Balances the back button, so the title sits in the middle. */}
					<View style={styles.back} />
				</View>

				<View style={styles.body}>
					{uri &&
						(ExpoVideo ? (
							// Keyed by uri, so opening a different clip builds a fresh player
							// instead of reusing the last one mid-playback.
							<Player key={uri} uri={uri} />
						) : (
							<Text style={styles.unavailable}>{t("previewUnavailable")}</Text>
						))}
				</View>
			</View>
		</Modal>
	);
}

/**
 * Split out so the player hook is only ever called when the module exists —
 * a hook cannot sit behind the availability check in the same component.
 */
function Player({ uri }: { uri: string }) {
	const { t } = useTranslate("comp:fieldUpload.");
	const player = ExpoVideo!.useVideoPlayer(uri, (p) => {
		p.play();
	});
	// A spinner over the clip while it loads or buffers, and a line if it cannot
	// be played at all — a stored video over a phone connection takes a while,
	// and a black screen until then reads as broken.
	const [status, setStatus] = useState<string>(player.status);
	useEffect(() => {
		const sub = player.addListener("statusChange", ({ status: next }) =>
			setStatus(next),
		);
		return () => sub.remove();
	}, [player]);
	const VideoView = ExpoVideo!.VideoView;
	return (
		<View style={styles.playerWrap}>
			<VideoView
				player={player}
				style={styles.video}
				contentFit="contain"
				nativeControls
			/>
			{(status === "loading" || status === "idle") && (
				<View style={styles.overlay} pointerEvents="none">
					<ActivityIndicator size="large" color="#fff" />
					<Text style={styles.overlayText}>{t("videoLoading")}</Text>
				</View>
			)}
			{status === "error" && (
				<View style={styles.overlay} pointerEvents="none">
					<Text style={styles.unavailable}>{t("videoLoadFailed")}</Text>
				</View>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	screen: { flex: 1, backgroundColor: "#000" },
	header: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 8,
		paddingBottom: 10,
	},
	back: { width: 40, height: 36, justifyContent: "center" },
	title: {
		flex: 1,
		textAlign: "center",
		color: "#fff",
		fontSize: 16,
		fontWeight: "600",
	},
	body: { flex: 1, alignItems: "center", justifyContent: "center" },
	playerWrap: { width: "100%", height: "100%" },
	video: { width: "100%", height: "100%" },
	overlay: {
		...StyleSheet.absoluteFill,
		alignItems: "center",
		justifyContent: "center",
		gap: 12,
	},
	overlayText: { color: "#fff", fontSize: 14, opacity: 0.85 },
	unavailable: {
		color: "#fff",
		textAlign: "center",
		paddingHorizontal: 32,
		fontSize: 15,
	},
});
