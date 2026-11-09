import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useState } from "react";
import { Modal, StyleSheet, TouchableOpacity, View } from "react-native";
import ImageViewer from "react-native-image-zoom-viewer";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/ui/font-text";
import usePlatform from "@/hooks/platform.hook";

interface Props {
	uri: string | null;
	onClose: () => void;
	/**
	 * The whole set `uri` belongs to (a job's pictures), so the viewer can swipe
	 * or arrow through them. Left out, only `uri` is shown.
	 */
	uris?: string[];
}

export const ImagePreviewModal = ({ uri, onClose, uris }: Props) => {
	// Above the early return: hooks cannot be skipped on the render where `uri`
	// is null, or the hook order changes between renders.
	const insets = useSafeAreaInsets();
	const { isIOS } = usePlatform();
	// Already full URLs from the API, or local files — nothing to resolve.
	const list = uri ? (uris?.includes(uri) ? uris : [uri]) : [];
	const [index, setIndex] = useState(() =>
		Math.max(0, list.indexOf(uri ?? "")),
	);

	if (!uri) return null;
	const images = list.map((url) => ({ url }));
	const hasMany = list.length > 1;
	const top = (isIOS ? insets.top : 0) + 16;

	return (
		<Modal
			visible={!!uri}
			transparent
			animationType="fade"
			onRequestClose={onClose}
			statusBarTranslucent
		>
			<View style={styles.fill}>
				<ImageViewer
					imageUrls={images}
					// Driven from here rather than by the viewer's own arrows: those move
					// to the next picture without loading it, so it stayed black. A new
					// `index` makes the viewer load that picture and jump to it.
					index={index}
					onChange={(i) => {
						if (typeof i === "number") setIndex(i);
					}}
					renderIndicator={(current, total) =>
						hasMany ? (
							<Text style={[styles.counter, { top: top + 8 }]}>
								{`${current}/${total}`}
							</Text>
						) : (
							<></>
						)
					}
					onCancel={onClose}
					enableSwipeDown
					onSwipeDown={onClose}
					backgroundColor="#000"
					renderHeader={() => (
						<TouchableOpacity
							// The modal is statusBarTranslucent, so on iOS the viewer runs up
							// under the notch and the close button lands beneath it. Android
							// keeps the flat 16 it always had.
							style={[styles.closeButton, { top }]}
							onPress={onClose}
						>
							<Text style={styles.closeText}>✕</Text>
						</TouchableOpacity>
					)}
				/>
				{/* A mouse cannot swipe: arrows step through the set on the web, and
				    are easy to tap on a phone as well. */}
				{hasMany && index > 0 && (
					<TouchableOpacity
						accessibilityRole="button"
						accessibilityLabel="Previous"
						style={[styles.arrow, styles.arrowLeft]}
						onPress={() => setIndex((i) => Math.max(0, i - 1))}
					>
						<ChevronLeft size={26} color="#fff" />
					</TouchableOpacity>
				)}
				{hasMany && index < list.length - 1 && (
					<TouchableOpacity
						accessibilityRole="button"
						accessibilityLabel="Next"
						style={[styles.arrow, styles.arrowRight]}
						onPress={() => setIndex((i) => Math.min(list.length - 1, i + 1))}
					>
						<ChevronRight size={26} color="#fff" />
					</TouchableOpacity>
				)}
			</View>
		</Modal>
	);
};

const styles = StyleSheet.create({
	fill: { flex: 1 },
	closeButton: {
		position: "absolute",
		top: 16,
		right: 16,
		zIndex: 10,
		width: 36,
		height: 36,
		borderRadius: 18,
		backgroundColor: "rgba(255,255,255,0.2)",
		alignItems: "center",
		justifyContent: "center",
	},
	closeText: {
		color: "#fff",
		fontSize: 16,
		fontWeight: "700",
	},
	counter: {
		position: "absolute",
		alignSelf: "center",
		color: "#fff",
		fontSize: 14,
		fontWeight: "600",
		backgroundColor: "rgba(0,0,0,0.45)",
		paddingHorizontal: 10,
		paddingVertical: 3,
		borderRadius: 999,
		overflow: "hidden",
	},
	arrow: {
		position: "absolute",
		top: "50%",
		marginTop: -22,
		width: 44,
		height: 44,
		borderRadius: 22,
		// Dark, not the close button's light tint: an arrow often sits over the
		// picture itself, and a light one vanished on bright photos.
		backgroundColor: "rgba(0,0,0,0.5)",
		borderWidth: StyleSheet.hairlineWidth,
		borderColor: "rgba(255,255,255,0.35)",
		alignItems: "center",
		justifyContent: "center",
	},
	arrowLeft: { left: 16 },
	arrowRight: { right: 16 },
});
