import { Image, type ImageStyle } from "expo-image";
import type React from "react";
import { useState } from "react";
import {
	Modal,
	ScrollView,
	type StyleProp,
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions,
	View,
} from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import ImageViewer from "react-native-image-zoom-viewer";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/ui/font-text";

/** Same breakpoint as the modal's wide layout (`components/ui/modal.tsx`). */
interface ImageGalleryProps {
	images: string[];
}

const ImageC = ({
	image,
	priority,
	style,
	contentFit = "cover",
}: {
	contentFit?: "contain" | "cover";
	image: string;
	priority?: "high";
	style?: StyleProp<ImageStyle>;
}) => {
	return (
		<Image
			alt=""
			source={{ uri: image }}
			style={style ? style : styles.image}
			contentFit={contentFit}
			priority={priority}
		/>
	);
};

const ImageGallery: React.FC<ImageGalleryProps> = ({ images }) => {
	const [isOpen, setIsOpen] = useState(false);
	const [activeIndex, setActiveIndex] = useState(0);
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();

	if (!images || images.length === 0) {
		return null;
	}

	// Full URLs from the API — the backend resolves the storage keys.
	const zoomViewerImages = images.map((img) => ({ url: img }));

	const displayImages = images.slice(0, 4);
	const remainingImagesCount = images.length - displayImages.length;

	const openAt = (index: number) => {
		setActiveIndex(index);
		setIsOpen(true);
	};

	const close = () => setIsOpen(false);

	const renderImages = () => {
		const imageCount = displayImages.length;

		if (imageCount === 1) {
			return (
				<View style={styles.container}>
					<TouchableOpacity
						style={styles.singleImage}
						onPress={() => openAt(0)}
						activeOpacity={0.9}
					>
						<ImageC image={displayImages[0]} />
					</TouchableOpacity>
				</View>
			);
		}

		if (imageCount === 2) {
			return (
				<View style={styles.container}>
					<View style={styles.twoImageGrid}>
						{displayImages.map((image, index) => (
							<TouchableOpacity
								key={index}
								style={styles.twoImageItem}
								onPress={() => openAt(index)}
								activeOpacity={0.9}
							>
								<ImageC image={image} />
							</TouchableOpacity>
						))}
					</View>
				</View>
			);
		}

		if (imageCount === 3) {
			return (
				<View style={styles.container}>
					<View style={styles.threeImageGrid}>
						{displayImages.map((image, index) => (
							<TouchableOpacity
								key={index}
								style={[
									styles.threeImageItem,
									index === 0 && styles.threeImageLarge,
								]}
								onPress={() => openAt(index)}
								activeOpacity={0.9}
							>
								<ImageC image={image} />
							</TouchableOpacity>
						))}
					</View>
				</View>
			);
		}

		return (
			<View style={styles.container}>
				<View
					style={[
						styles.fourImageGrid,
						isDesktop && styles.fourImageGridDesktop,
					]}
				>
					{displayImages.map((image, index) => (
						<TouchableOpacity
							key={index}
							style={styles.fourImageItem}
							onPress={() => openAt(index)}
							activeOpacity={0.9}
						>
							<ImageC image={image} />

							{index === 3 && remainingImagesCount > 0 && (
								<View style={styles.overlay}>
									<Text style={styles.overlayText}>
										+{remainingImagesCount}
									</Text>
								</View>
							)}
						</TouchableOpacity>
					))}
				</View>
			</View>
		);
	};

	return (
		<View>
			{renderImages()}

			<Modal
				visible={isOpen}
				transparent
				animationType="fade"
				onRequestClose={close}
				statusBarTranslucent
			>
				<View style={styles.modalContainer}>
					{/* Top Header - Using top safe area insets as padding */}
					<View
						style={[
							styles.modalHeader,
							{ paddingTop: Math.max(insets.top, 16) },
						]}
					>
						<Text style={styles.counter}>
							{activeIndex + 1} / {images.length}
						</Text>
						<TouchableOpacity onPress={close} style={styles.closeButton}>
							<Text style={styles.closeButtonText}>Close</Text>
						</TouchableOpacity>
					</View>

					{/* Image Viewer Center Canvas */}
					<View style={styles.zoomViewerContainer}>
						<ImageViewer
							imageUrls={zoomViewerImages}
							index={activeIndex}
							onChange={(index) => index !== undefined && setActiveIndex(index)}
							onCancel={close}
							enableSwipeDown
							onSwipeDown={close}
							backgroundColor="transparent"
							renderIndicator={() => <></>}
							style={styles.zoomViewer}
						/>
					</View>

					{/* Bottom Thumbnails List - Using bottom safe area insets as padding */}
					<View
						style={[
							styles.thumbnailContainer,
							{ paddingBottom: Math.max(insets.bottom, 16) },
						]}
					>
						<ScrollView
							horizontal
							showsHorizontalScrollIndicator={false}
							contentContainerStyle={styles.thumbnailContent}
						>
							{images.map((src, i) => (
								<TouchableOpacity
									key={i}
									onPress={() => setActiveIndex(i)}
									style={[
										styles.thumbnail,
										i === activeIndex && styles.thumbnailActive,
									]}
									activeOpacity={0.7}
								>
									<ImageC image={src} style={styles.thumbnailImage} />
								</TouchableOpacity>
							))}
						</ScrollView>
					</View>
				</View>
			</Modal>
		</View>
	);
};

const styles = StyleSheet.create({
	container: {
		borderRadius: 8,
		overflow: "hidden",
	},
	singleImage: {
		width: "100%",
		aspectRatio: 16 / 9,
		backgroundColor: "#f5f5f5",
	},
	twoImageGrid: {
		flexDirection: "row",
		gap: 2,
	},
	twoImageItem: {
		flex: 1,
		aspectRatio: 4 / 5,
		backgroundColor: "#f5f5f5",
	},
	threeImageGrid: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 2,
		height: 256,
	},
	threeImageItem: {
		backgroundColor: "#f5f5f5",
		width: "33.33%",
		height: "50%",
	},
	threeImageLarge: {
		width: "66.66%",
		height: "100%",
	},
	fourImageGrid: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 2,
		height: 256,
	},
	// 50% taller than the phone's 256 where there is room for it.
	fourImageGridDesktop: {
		height: 384,
	},
	fourImageItem: {
		width: "49.5%",
		height: "49.5%",
		backgroundColor: "#f5f5f5",
	},
	image: {
		width: "100%",
		height: "100%",
	},
	overlay: {
		...StyleSheet.absoluteFill,
		backgroundColor: "rgba(0, 0, 0, 0.5)",
		alignItems: "center",
		justifyContent: "center",
	},
	overlayText: {
		color: "white",
		fontSize: 24,
		fontWeight: "bold",
	},
	modalContainer: {
		flex: 1,
		backgroundColor: "black",
		flexDirection: "column", // Stack layouts neatly
	},
	modalHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		paddingHorizontal: 20,
		paddingBottom: 16,
		backgroundColor: "black", // Match modal backdrop background
	},
	counter: {
		color: "white",
		fontSize: 16,
		fontWeight: "600",
	},
	closeButton: {
		backgroundColor: "rgba(255, 255, 255, 0.2)",
		paddingHorizontal: 16,
		paddingVertical: 8,
		borderRadius: 20,
	},
	closeButtonText: {
		color: "white",
		fontSize: 14,
		fontWeight: "600",
	},
	zoomViewerContainer: {
		flex: 1, // Automatically occupies all remaining vertical space safely
	},
	zoomViewer: {
		flex: 1,
	},
	thumbnailContainer: {
		paddingTop: 12,
		backgroundColor: "black",
	},
	thumbnailContent: {
		paddingHorizontal: 16,
		gap: 10,
	},
	thumbnail: {
		width: 60,
		height: 60,
		borderRadius: 8,
		overflow: "hidden",
		borderWidth: 2,
		borderColor: "rgba(255,255,255,0.3)",
	},
	thumbnailActive: {
		borderColor: "white",
		transform: [{ scale: 1.05 }],
	},
	thumbnailImage: {
		width: "100%",
		height: "100%",
	},
});

export default ImageGallery;
