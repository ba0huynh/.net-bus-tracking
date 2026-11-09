import * as ImagePicker from "expo-image-picker";
import { FilePlus, FileText, Film, ImagePlus, X } from "lucide-react-native";
import { useState } from "react";
import {
	Image,
	Pressable,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import Toast from "react-native-toast-message";
import { keepMedia } from "@/common/functions/keep-media";
import {
	type JobFieldType,
	JobFieldTypes,
} from "@/common/types/job-field.type";
import PdfPreviewModal from "@/components/pdf-preview-modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import VideoFrameThumbnail from "@/components/video-frame-thumbnail";
import VideoPreviewModal from "@/components/video-preview-modal";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import FileService from "@/services/File";

/**
 * expo-document-picker, if this build has it — the same guarded require as
 * expo-video: a native module only exists in binaries built after it was
 * added, and a static import would take the whole form down in an older one.
 */
let DocumentPicker: typeof import("expo-document-picker") | null = null;
try {
	DocumentPicker = require("expo-document-picker");
} catch {
	DocumentPicker = null;
}

const PDF_MIME = "application/pdf";

/**
 * One file on an upload field: either picked on this device and not sent yet,
 * or already in storage.
 *
 * `key` is what tells the two apart. A picked file has none until
 * `uploadPickedFiles` sends it; a stored one arrives with its key and its url
 * as `uri`, so it previews the same way and is never uploaded twice.
 */
export type PickedFile = {
	/** A local file for something just picked; the stored url otherwise. */
	uri: string;
	/** Present once the file is in storage. */
	key?: string;
	/** Needed to upload a picked file with the right content type. */
	mimeType?: string | null;
	/** The picked document's own name, shown on its tile. */
	name?: string;
};

/**
 * Sends whatever on a field is not in storage yet, and returns every key.
 *
 * Deliberately separate from the picker and called at submit: uploading as
 * files were picked left a file in storage for every form that was started
 * and then abandoned, and for every picture swapped out before sending.
 *
 * Files that already have a key pass straight through, so a submit retried
 * after a refusal does not upload the same files again — provided the caller
 * stores the returned list back in place of what it passed in.
 */
export async function uploadPickedFiles(
	files: PickedFile[],
	{
		type,
		storagePrefix,
		token,
	}: { type: JobFieldType; storagePrefix: string; token: string },
): Promise<PickedFile[]> {
	const isVideo = type === JobFieldTypes.Video;
	const isPdf = type === JobFieldTypes.Pdf;
	const sent: PickedFile[] = [];
	// One at a time: parallel uploads of several videos is a lot of memory on a
	// phone, and a failure partway is far easier to reason about in order.
	for (const file of files) {
		if (file.key) {
			sent.push(file);
			continue;
		}
		const key = `${storagePrefix}/${Date.now()}-${Math.random()
			.toString(36)
			.slice(2, 8)}`;
		const result = isPdf
			? await FileService.uploadFile({
					key,
					uri: file.uri,
					mimeType: PDF_MIME,
					token,
				})
			: isVideo
				? await FileService.uploadVideo({
						key,
						videoUri: file.uri,
						token,
						mimeType: file.mimeType,
					})
				: await FileService.uploadImage({
						key,
						token,
						image: {
							uri: file.uri,
							mimeType: file.mimeType ?? undefined,
						} as ImagePicker.ImagePickerAsset,
					});
		// Thrown, not skipped: recording a key whose file never landed would
		// submit an answer pointing at nothing. Callers already catch and show
		// "upload failed".
		if (!result.ok) throw new Error(`Upload failed (HTTP ${result.status})`);
		sent.push({ ...file, key });
	}
	return sent;
}

/**
 * Picks media and shows it — nothing leaves the device here.
 *
 * Uploading is the submitting screen's job, through `uploadPickedFiles`.
 */
export default function FieldUploadInput({
	type,
	files,
	onChange,
	disabled,
}: {
	type: JobFieldType;
	files: PickedFile[];
	onChange: (files: PickedFile[]) => void;
	disabled?: boolean;
}) {
	const { colors } = useTheme();
	const { t } = useTranslate("comp:fieldUpload.");
	const [previewUri, setPreviewUri] = useState<string | null>(null);
	const [pdfUri, setPdfUri] = useState<string | null>(null);

	const isVideo = type === JobFieldTypes.Video;
	const isPdf = type === JobFieldTypes.Pdf;

	const pickPdf = async () => {
		if (!DocumentPicker) {
			Toast.show({ type: "error", text1: t("pickerUnavailable") });
			return;
		}
		const result = await DocumentPicker.getDocumentAsync({
			type: PDF_MIME,
			multiple: true,
			// A file the app can still read at submit time, when it is uploaded.
			copyToCacheDirectory: true,
		});
		if (result.canceled) return;
		// The web dialog can be switched to "All files"; only PDFs go through.
		const picked = result.assets.filter(
			(asset) =>
				asset.mimeType === PDF_MIME || /\.pdf$/i.test(asset.name ?? ""),
		);
		if (picked.length === 0) return;
		onChange([
			...files,
			...picked.map((asset) => ({
				uri: asset.uri,
				mimeType: PDF_MIME,
				name: asset.name,
			})),
		]);
	};

	const pick = async () => {
		if (disabled) return;
		if (isPdf) return pickPdf();
		const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
		if (status !== "granted") return;

		const result = await ImagePicker.launchImageLibraryAsync({
			mediaTypes: isVideo ? ["videos"] : ["images"],
			// iOS: H.264 video (and JPEG photos) rather than HEVC/HEIC, which other
			// phones and browsers often cannot play. Ignored elsewhere.
			preferredAssetRepresentationMode:
				ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
			allowsMultipleSelection: true,
			// Keeps the picked order, so the tiles (and the uploaded keys) follow
			// the order the worker tapped them in.
			orderedSelection: true,
			quality: 0.8,
		});
		if (result.canceled) return;
		const picked = keepMedia(result.assets, isVideo ? "video" : "image");
		if (picked.length === 0) return;

		onChange([
			...files,
			...picked.map((asset) => ({
				uri: asset.uri,
				mimeType: asset.mimeType,
			})),
		]);
	};

	const remove = (index: number) =>
		onChange(files.filter((_, i) => i !== index));

	return (
		<View surface="transparent" style={styles.container}>
			{files.length > 0 && (
				<ScrollView horizontal showsHorizontalScrollIndicator={false}>
					<View surface="transparent" style={styles.thumbRow}>
						{files.map((file, index) => (
							// By position, not uri: the same photo can be picked twice.
							<View
								key={`${index}-${file.uri}`}
								surface="transparent"
								style={styles.thumbWrap}
							>
								{isPdf ? (
									<Pressable
										onPress={() => setPdfUri(file.uri)}
										style={[
											styles.thumb,
											styles.pdfTile,
											{
												backgroundColor: colors.surface,
												borderColor: colors.border,
											},
										]}
									>
										<FileText size={22} color={colors.primary} />
										<Text
											variant="muted"
											style={styles.pdfName}
											numberOfLines={2}
										>
											{file.name || t("pdf", { index: index + 1 })}
										</Text>
									</Pressable>
								) : isVideo ? (
									// Its first frame, tap to watch it before sending.
									<Pressable onPress={() => setPreviewUri(file.uri)}>
										<VideoFrameThumbnail uri={file.uri} style={styles.thumb} />
									</Pressable>
								) : (
									<Image source={{ uri: file.uri }} style={styles.thumb} />
								)}
								{!disabled && (
									<Pressable
										onPress={() => remove(index)}
										hitSlop={8}
										style={[styles.remove, { backgroundColor: colors.surface }]}
									>
										<X size={12} color={colors.textMuted} />
									</Pressable>
								)}
							</View>
						))}
					</View>
				</ScrollView>
			)}

			{!disabled && (
				<TouchableOpacity
					onPress={pick}
					style={[
						styles.addButton,
						{ borderColor: colors.border, backgroundColor: colors.surface },
					]}
				>
					{isPdf ? (
						<FilePlus size={16} color={colors.primary} />
					) : isVideo ? (
						<Film size={16} color={colors.primary} />
					) : (
						<ImagePlus size={16} color={colors.primary} />
					)}
					<Text style={[styles.addLabel, { color: colors.primary }]}>
						{isPdf ? t("addPdf") : isVideo ? t("addVideo") : t("addImage")}
					</Text>
				</TouchableOpacity>
			)}

			<VideoPreviewModal uri={previewUri} onClose={() => setPreviewUri(null)} />
			<PdfPreviewModal uri={pdfUri} onClose={() => setPdfUri(null)} />
		</View>
	);
}

const styles = StyleSheet.create({
	container: { gap: 10 },
	thumbRow: { flexDirection: "row", gap: 10, paddingRight: 4 },
	thumbWrap: { position: "relative", paddingTop: 6, paddingRight: 6 },
	thumb: { width: 72, height: 72, borderRadius: 10 },
	pdfTile: {
		borderWidth: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 4,
		paddingHorizontal: 6,
	},
	pdfName: { fontSize: 10, textAlign: "center" },
	remove: {
		position: "absolute",
		top: 0,
		right: 0,
		width: 20,
		height: 20,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
	},
	addButton: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		paddingVertical: 12,
		borderRadius: 10,
		borderWidth: 1,
		borderStyle: "dashed",
	},
	addLabel: { fontSize: 14, fontWeight: "600" },
});
