import type { ImagePickerAsset } from "expo-image-picker";
import env from "@/../env";
import generateRandomId from "@/common/functions/generateRandomId";
import type { Coordinate } from "@/common/interfaces/Location";
import FileService from "@/services/File";
import api from "@/utils/api";

export type ReportMediaType = "photo" | "video";

export interface ShiftReportMediaUploadItem {
	asset: ImagePickerAsset;
	type: ReportMediaType;
}

/**
 * Sends a report on a shift that is under way: the photos/videos first, then
 * the report naming them. Resolves to whether it was saved — a file that did not
 * upload is not reported, so the employer never gets a report with nothing
 * behind it.
 */
export async function sendShiftReport({
	token,
	userId,
	shiftId,
	location,
	groupId,
	media,
	mediaType,
	medias,
	message,
}: {
	token: string;
	userId: string;
	shiftId: string;
	location?: Coordinate | null;
	groupId?: string;
	media?: ImagePickerAsset | null;
	mediaType?: ReportMediaType | null;
	medias?: ShiftReportMediaUploadItem[];
	message: string;
}) {
	const mediaItems: ShiftReportMediaUploadItem[] = [];
	if (medias && medias.length > 0) {
		mediaItems.push(...medias);
	} else if (media && mediaType) {
		mediaItems.push({ asset: media, type: mediaType });
	}

	const uploadedMedias: { mediaKey: string; mediaType: ReportMediaType }[] = [];
	for (const item of mediaItems) {
		const key = `shift-reports/${shiftId}/${userId}/${generateRandomId()}`;
		const uploaded = await (item.type === "video"
			? FileService.uploadVideo({
					key,
					videoUri: item.asset.uri,
					mimeType: item.asset.mimeType,
					token,
				})
			: FileService.uploadImage({ key, image: item.asset, token })
		).catch(() => ({ ok: false }));
		if (!uploaded.ok) return false;
		uploadedMedias.push({ mediaKey: key, mediaType: item.type });
	}

	const res = await api.fetch(`${env.API_URL}/shifts/${shiftId}/reports`, {
		method: "POST",
		token,
		body: {
			location: location || undefined,
			groupId,
			message: message.trim() || undefined,
			medias: uploadedMedias.length > 0 ? uploadedMedias : undefined,
			mediaKey:
				uploadedMedias.length === 1 ? uploadedMedias[0].mediaKey : undefined,
			mediaType:
				uploadedMedias.length === 1 ? uploadedMedias[0].mediaType : undefined,
		},
	});
	return res.ok;
}
