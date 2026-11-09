import type { ImagePickerAsset } from "expo-image-picker";
import Toast from "react-native-toast-message";
import i18n from "@/i18n";

type Kind = "image" | "video";

/**
 * What the server accepts (backend FileHelper.upload): anything else would be
 * rejected on upload, so it is stopped here, where the user can be told why.
 */
const MIME: Record<Kind, string[]> = {
	image: ["image/jpeg", "image/png", "image/webp"],
	video: ["video/mp4", "video/quicktime"],
};
const EXTENSIONS: Record<Kind, RegExp> = {
	image: /\.(jpe?g|png|webp)$/i,
	video: /\.(mp4|mov)$/i,
};

/** The asset's MIME type, from the picker or from a `data:` URI. */
function mimeOf(asset: ImagePickerAsset): string | undefined {
	if (asset.mimeType) return asset.mimeType;
	if (asset.uri.startsWith("data:"))
		return asset.uri.slice(5, asset.uri.indexOf(";"));
	return undefined;
}

/** Whether a picked asset is an image (or a video), on the evidence there is. */
function isKind(asset: ImagePickerAsset, kind: Kind): boolean {
	const mime = mimeOf(asset);
	if (mime) return MIME[kind].includes(mime.toLowerCase());
	if (asset.type === "image" || asset.type === "video")
		return asset.type === kind;
	const name = asset.fileName ?? asset.uri.split("?")[0];
	if (/\.[a-z0-9]{2,5}$/i.test(name)) return EXTENSIONS[kind].test(name);
	// Nothing to go on (a native camera shot has no name or type): trust the picker.
	return true;
}

/**
 * Whether a picked asset is a video — the picker's word for it, else its MIME
 * type. For pickers that offer both, to send each kind the right way.
 */
export function isVideoAsset(asset: ImagePickerAsset): boolean {
	if (asset.type === "video") return true;
	if (asset.type === "image") return false;
	return (mimeOf(asset) ?? "").toLowerCase().startsWith("video/");
}

/**
 * The picked assets that really are images (or videos), with a toast when
 * anything else was dropped.
 *
 * The phone pickers only offer photos, but the web one is a file dialog where
 * "All files" lets a PDF or a document through — which then failed to upload,
 * or uploaded as a broken image, with nothing said.
 */
export function keepMedia(
	assets: ImagePickerAsset[],
	kind: Kind = "image",
): ImagePickerAsset[] {
	const kept = assets.filter((a) => isKind(a, kind));
	if (kept.length < assets.length) {
		Toast.show({
			type: "error",
			text1: i18n.t(
				kind === "image" ? "common.notImageTitle" : "common.notVideoTitle",
			),
			text2: i18n.t(
				kind === "image" ? "common.notImageBody" : "common.notVideoBody",
			),
		});
	}
	return kept;
}
