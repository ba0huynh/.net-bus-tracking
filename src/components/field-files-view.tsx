import { Download, FileText, Film } from "lucide-react-native";
import { useState } from "react";
import {
	ActivityIndicator,
	Image,
	Pressable,
	ScrollView,
	StyleSheet,
} from "react-native";
import {
	type DownloadKind,
	downloadFileWithToast,
} from "@/common/functions/download-file";
import {
	type JobFieldType,
	JobFieldTypes,
} from "@/common/types/job-field.type";
import { ImagePreviewModal } from "@/components/image-preview-modal";
import PdfPreviewModal from "@/components/pdf-preview-modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import VideoPreviewModal from "@/components/video-preview-modal";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

const kindOf = (type: JobFieldType): DownloadKind =>
	type === JobFieldTypes.Video
		? "video"
		: type === JobFieldTypes.Pdf
			? "pdf"
			: "image";

/**
 * What a worker uploaded for one field, read-only — the employer's view of an
 * application-form answer or a worker field.
 *
 * Images open in the zoomable preview, videos in the player, PDFs in the PDF
 * viewer. Every file has a download button on its tile, to keep a copy on the
 * device (see `downloadFile` for where it lands on each platform).
 */
export default function FieldFilesView({
	type,
	files,
}: {
	type: JobFieldType;
	files: string[];
}) {
	const { colors } = useTheme();
	const { t } = useTranslate("comp:fieldUpload.");
	const [imageUri, setImageUri] = useState<string | null>(null);
	const [videoUri, setVideoUri] = useState<string | null>(null);
	const [pdfUri, setPdfUri] = useState<string | null>(null);
	const [downloading, setDownloading] = useState<Set<string>>(new Set());

	if (files.length === 0) return null;
	const kind = kindOf(type);

	const open = (file: string) =>
		kind === "video"
			? setVideoUri(file)
			: kind === "pdf"
				? setPdfUri(file)
				: setImageUri(file);

	const download = async (file: string) => {
		if (downloading.has(file)) return;
		setDownloading((prev) => new Set(prev).add(file));
		await downloadFileWithToast(file, kind);
		setDownloading((prev) => {
			const next = new Set(prev);
			next.delete(file);
			return next;
		});
	};

	return (
		<>
			<ScrollView horizontal showsHorizontalScrollIndicator={false}>
				<View surface="transparent" style={styles.row}>
					{files.map((file, index) => (
						<View key={file} surface="transparent" style={styles.tileWrap}>
							<Pressable onPress={() => open(file)}>
								{kind === "image" ? (
									<Image source={{ uri: file }} style={styles.tile} />
								) : (
									<View
										style={[
											styles.tile,
											styles.iconTile,
											{ backgroundColor: colors.surface },
										]}
									>
										{kind === "video" ? (
											<Film size={20} color={colors.textMuted} />
										) : (
											<FileText size={20} color={colors.primary} />
										)}
										<Text variant="muted" style={styles.tileLabel}>
											{t(kind === "video" ? "video" : "pdf", {
												index: index + 1,
											})}
										</Text>
									</View>
								)}
							</Pressable>
							<Pressable
								onPress={() => download(file)}
								hitSlop={8}
								accessibilityLabel={t("download")}
								style={[
									styles.download,
									{ backgroundColor: colors.background },
								]}
							>
								{downloading.has(file) ? (
									<ActivityIndicator size="small" color={colors.primary} />
								) : (
									<Download size={13} color={colors.primary} />
								)}
							</Pressable>
						</View>
					))}
				</View>
			</ScrollView>

			<ImagePreviewModal uri={imageUri} onClose={() => setImageUri(null)} />
			<VideoPreviewModal uri={videoUri} onClose={() => setVideoUri(null)} />
			<PdfPreviewModal
				uri={pdfUri}
				onClose={() => setPdfUri(null)}
				canDownload
			/>
		</>
	);
}

const styles = StyleSheet.create({
	row: { flexDirection: "row", gap: 10, paddingVertical: 2 },
	tileWrap: { position: "relative", paddingTop: 6, paddingRight: 6 },
	tile: { width: 72, height: 72, borderRadius: 8 },
	iconTile: {
		paddingHorizontal: 6,
		alignItems: "center",
		justifyContent: "center",
		gap: 4,
	},
	tileLabel: { fontSize: 11, fontWeight: "600" },
	download: {
		position: "absolute",
		top: 0,
		right: 0,
		width: 26,
		height: 26,
		borderRadius: 13,
		alignItems: "center",
		justifyContent: "center",
		shadowColor: "#000",
		shadowOpacity: 0.15,
		shadowRadius: 3,
		shadowOffset: { width: 0, height: 1 },
		elevation: 2,
	},
});
