import * as FileSystem from "expo-file-system/legacy";
import type { ImagePickerAsset } from "expo-image-picker";
import { Platform } from "react-native";
import env from "@/../env";
import api from "@/utils/api";
export default class FileService {
	public static async uploadImage({
		key,
		image,
		token,
	}: {
		key: string;
		image: ImagePickerAsset;
		token: string;
	}) {
		const fileUri = image.uri;
		const fileType = image.mimeType || "image/jpeg"; // or determine from file

		const uploadUrl = await api.fetchJson<string>(`${env.API_URL}/files`, {
			method: "POST",
			body: { mime: fileType, key },
			token,
		});

		// Returned so callers can tell whether the bytes landed.
		return await FileService.upload({
			file: fileUri,
			url: uploadUrl,
			type: fileType,
		});
	}
	public static async uploadVideo({
		key,
		videoUri,
		token,
		mimeType,
	}: {
		key: string;
		videoUri: string;
		token: string;
		/** From the picker; read off the file's extension when it is missing. */
		mimeType?: string | null;
	}) {
		const fileUri = videoUri;
		// The real type, so an iPhone .mov is stored as what it is rather than
		// labelled MP4.
		const fileType =
			mimeType ||
			(/\.mov(\?|$)/i.test(videoUri) ? "video/quicktime" : "video/mp4");

		const uploadUrl = await api.fetchJson<string>(`${env.API_URL}/files`, {
			method: "POST",
			body: { mime: fileType, key },
			token,
		});

		// Returned so callers can tell whether the bytes landed.
		return await FileService.upload({
			file: fileUri,
			url: uploadUrl,
			type: fileType,
		});
	}

	/**
	 * Any other file (a PDF): asks for an upload url for its type, then sends it.
	 * Returned the same way, so callers check `ok`.
	 */
	public static async uploadFile({
		key,
		uri,
		mimeType,
		token,
	}: {
		key: string;
		uri: string;
		mimeType: string;
		token: string;
	}) {
		const uploadUrl = await api.fetchJson<string>(`${env.API_URL}/files`, {
			method: "POST",
			body: { mime: mimeType, key },
			token,
		});
		return await FileService.upload({
			file: uri,
			url: uploadUrl,
			type: mimeType,
		});
	}

	/**
	 * PUTs a local file straight to storage.
	 *
	 * `Content-Type` must match what the presigned URL was signed for, and no
	 * `Authorization` header is sent — the signature in the URL is the auth, and
	 * an extra header can invalidate it.
	 *
	 * Returns the result rather than throwing, so existing callers are unchanged;
	 * anything that cares whether the bytes landed should check `ok`. Ignoring it
	 * is how a "successful" submission ends up with no files behind it.
	 */
	public static async upload({
		file,
		url,
		type,
	}: {
		url: string;
		file: string;
		type: string;
	}) {
		// Web has no `uploadAsync` (it throws "not available on web"). There the
		// "file" is a blob: or data: URI from the picker or clipboard, which fetch
		// reads straight into a Blob to PUT.
		if (Platform.OS === "web") {
			try {
				const body = await (await fetch(file)).blob();
				const response = await fetch(url, {
					method: "PUT",
					headers: { "Content-Type": type },
					body,
				});
				return { ok: response.ok, status: response.status };
			} catch (error) {
				// A blocked request rejects instead of returning a status — most often
				// the storage bucket's CORS policy not listing this web origin. Kept to
				// the same `{ ok }` contract as native rather than throwing.
				console.warn(
					"[upload] request failed (check the bucket CORS policy)",
					error,
				);
				return { ok: false, status: 0 };
			}
		}

		const response = await FileSystem.uploadAsync(url, file, {
			httpMethod: "PUT",
			headers: {
				"Content-Type": type,
			},
		});
		return {
			ok: response.status >= 200 && response.status < 300,
			status: response.status,
		};
	}
}
