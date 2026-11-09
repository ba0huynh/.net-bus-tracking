import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import Toast from "react-native-toast-message";
import i18n from "@/i18n";

export type DownloadKind = "image" | "video" | "pdf";

/** Stored files have no extension in their key; the type decides the name. */
const EXTENSION_BY_MIME: Record<string, string> = {
	"image/jpeg": "jpg",
	"image/png": "png",
	"image/webp": "webp",
	"video/mp4": "mp4",
	"video/quicktime": "mov",
	"application/pdf": "pdf",
};
const FALLBACK: Record<DownloadKind, { mime: string; extension: string }> = {
	image: { mime: "image/jpeg", extension: "jpg" },
	video: { mime: "video/mp4", extension: "mp4" },
	pdf: { mime: "application/pdf", extension: "pdf" },
};

/** The folder an Android user picked once, so they are not asked every time. */
const ANDROID_FOLDER_KEY = "@jobfling/download-folder";

const { StorageAccessFramework: SAF } = FileSystem;

function headerOf(headers: Record<string, string>, name: string) {
	const key = Object.keys(headers).find((k) => k.toLowerCase() === name);
	return key ? headers[key] : undefined;
}

/** Saves into a folder the user chose — no storage permission needed. */
async function saveToAndroidFolder(
	localUri: string,
	fileName: string,
	mime: string,
): Promise<boolean> {
	const write = async (folder: string) => {
		const target = await SAF.createFileAsync(folder, fileName, mime);
		const base64 = await FileSystem.readAsStringAsync(localUri, {
			encoding: FileSystem.EncodingType.Base64,
		});
		await SAF.writeAsStringAsync(target, base64, {
			encoding: FileSystem.EncodingType.Base64,
		});
	};

	const saved = await AsyncStorage.getItem(ANDROID_FOLDER_KEY).catch(
		() => null,
	);
	if (saved) {
		try {
			await write(saved);
			return true;
		} catch {
			// The folder is gone or its permission was taken back: ask again.
			await AsyncStorage.removeItem(ANDROID_FOLDER_KEY).catch(() => {});
		}
	}
	const permission = await SAF.requestDirectoryPermissionsAsync();
	if (!permission.granted) return false;
	await write(permission.directoryUri);
	await AsyncStorage.setItem(ANDROID_FOLDER_KEY, permission.directoryUri).catch(
		() => {},
	);
	return true;
}

/** The browser saves it as a download; a cross-origin `<a download>` would only open it. */
async function downloadOnWeb(url: string, kind: DownloadKind) {
	const blob = await (await fetch(url)).blob();
	const extension = EXTENSION_BY_MIME[blob.type] ?? FALLBACK[kind].extension;
	const href = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = href;
	link.download = `jobfling-${Date.now()}.${extension}`;
	document.body.appendChild(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(href), 10_000);
	return true;
}

/**
 * Puts a stored file (an uploaded image, video or PDF) on this device.
 *
 * - iOS: the share sheet, which offers "Save Image" / "Save Video" for media
 *   and "Save to Files" for anything.
 * - Android: into a folder the user picks once (the system folder picker), so
 *   the app needs no photo or storage permission.
 * - Web: an ordinary browser download.
 *
 * Returns whether it was saved; false when the user backed out. iOS cannot tell
 * a save from a cancelled share sheet, so it reports false either way.
 */
export async function downloadFile(
	url: string,
	kind: DownloadKind,
): Promise<boolean> {
	if (Platform.OS === "web") return downloadOnWeb(url, kind);

	const directory = FileSystem.cacheDirectory;
	if (!directory) throw new Error("No cache directory");
	const temp = `${directory}download-${Date.now()}`;
	const result = await FileSystem.downloadAsync(url, temp);
	if (result.status < 200 || result.status >= 300)
		throw new Error(`Download failed (HTTP ${result.status})`);

	const mime =
		headerOf(result.headers, "content-type")
			?.split(";")[0]
			?.trim()
			.toLowerCase() || FALLBACK[kind].mime;
	const extension = EXTENSION_BY_MIME[mime] ?? FALLBACK[kind].extension;
	const baseName = `jobfling-${Date.now()}`;
	// Named with its extension, which is how the photo library and the Files
	// app tell what it is.
	const file = `${directory}${baseName}.${extension}`;
	await FileSystem.moveAsync({ from: temp, to: file });

	try {
		if (Platform.OS === "ios") {
			await Sharing.shareAsync(file, {
				mimeType: mime,
				UTI: mime === "application/pdf" ? "com.adobe.pdf" : undefined,
			});
			return false;
		}
		return await saveToAndroidFolder(file, baseName, mime);
	} finally {
		FileSystem.deleteAsync(file, { idempotent: true }).catch(() => {});
	}
}

/** `downloadFile` with the toasts every caller wants. */
export async function downloadFileWithToast(url: string, kind: DownloadKind) {
	try {
		const saved = await downloadFile(url, kind);
		if (saved)
			Toast.show({
				type: "success",
				text1: i18n.t("comp:fieldUpload.downloaded"),
			});
	} catch (error) {
		console.error("download failed", error);
		Toast.show({
			type: "error",
			text1: i18n.t("comp:fieldUpload.downloadFailed"),
		});
	}
}
