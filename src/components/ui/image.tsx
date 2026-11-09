import { Image as ExpoImage, type ImageStyle } from "expo-image";
import { useState } from "react";
import { type StyleProp, StyleSheet, TouchableOpacity } from "react-native";
import { ImagePreviewModal } from "@/components/image-preview-modal";
import { useAppLinksStore } from "@/features/init/app-links.store";

/**
 * What to hand the image component.
 *
 * Every image from the API is already a full URL — the backend resolves storage
 * keys through `getFileUrl`, so the CDN address lives in one place and the app
 * never has to know it. Everything else here is a local pick (`file://`,
 * `data:`), which renders as it is.
 */
export const getImageUrl = (source: string | null | undefined): string | null =>
	source || null;

interface ImageProps {
	style?: StyleProp<ImageStyle>;
	/**
	 * A URL, or a bundled asset — `require("…png")`, which is a number on
	 * native and an object on web.
	 */
	source?: string | number | { uri?: string } | null;
	contentFit?: "contain" | "cover" | "fill" | "none" | "scale-down";
	priority?: "normal" | "high" | "low" | null;
	enablePreview?: boolean; // 👈 New prop to enable fullscreen tap preview
	/**
	 * With `enablePreview`: the gallery this image is part of, so the full-screen
	 * viewer opens on this one and can move to the others.
	 */
	previewImages?: string[];
}

const Image = ({
	source,
	style,
	contentFit,
	priority,
	enablePreview = false, // Defaults to false
	previewImages,
}: ImageProps) => {
	const [isPreviewVisible, setIsPreviewVisible] = useState(false);
	// Only for an image with no address at all: the server sends the default
	// picture itself wherever it knows one is needed.
	const defaultAvatarUrl = useAppLinksStore((state) => state.defaultAvatarUrl);
	// A bundled asset goes to expo-image as it is: wrapping it in `{ uri }`
	// crashed the render ("undefined is not a function" on native,
	// "uri.startsWith is not a function" on web).
	if (source != null && typeof source !== "string") {
		return (
			<ExpoImage
				style={style}
				contentFit={contentFit}
				priority={priority}
				source={source}
			/>
		);
	}
	const uri = getImageUrl(source) || defaultAvatarUrl || undefined;

	// If previews are disabled or there's no valid image, just render the image natively
	if (!enablePreview || !uri) {
		return (
			<ExpoImage
				style={style}
				contentFit={contentFit}
				priority={priority}
				source={{ uri }}
			/>
		);
	}

	return (
		<>
			<TouchableOpacity
				activeOpacity={0.9}
				onPress={() => setIsPreviewVisible(true)}
				style={style}
			>
				<ExpoImage
					style={StyleSheet.flatten([style, { width: "100%", height: "100%" }])}
					contentFit={contentFit}
					priority={priority}
					source={{ uri }}
				/>
			</TouchableOpacity>

			{isPreviewVisible && (
				<ImagePreviewModal
					uri={isPreviewVisible ? uri : null}
					uris={previewImages}
					onClose={() => setIsPreviewVisible(false)}
				/>
			)}
		</>
	);
};

export default Image;
