import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import {
	ImagePlus,
	Play,
	Reply,
	SendHorizonal,
	X,
	XCircle,
} from "lucide-react-native";
import { type RefObject, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TextInputInstance } from "react-native";
import {
	type FlatList,
	Image,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	TextInput,
	TouchableOpacity,
} from "react-native";
import Toast from "react-native-toast-message";
import { isVideoAsset, keepMedia } from "@/common/functions/keep-media";
import { shadow } from "@/common/styles/shadow";
import useConfirm from "@/components/modals/use-confirm";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import VideoFrameThumbnail from "@/components/video-frame-thumbnail";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useChatMessageStore } from "@/features/chat/stores/chat-room.store";
import { useClipboard } from "@/hooks/contexts/clipboard.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import type { ChatMessageType } from "../stores/chat.type";

/**
 * The largest video sent in a chat. Nothing upstream caps an upload, and a
 * long phone clip runs to hundreds of megabytes — slow to send on mobile data
 * and slow for everyone else to load. Checked when the picker reports a size;
 * a file it does not (some web cases) goes through.
 */
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
/** Height of the message input on one line; the buttons beside it match. */
const INPUT_ROW_HEIGHT = 40;
/** Five 20px lines plus the input's 10px top and bottom padding. */
const MAX_INPUT_HEIGHT = 120;

// ─── Dynamic styles ───────────────────────────────────────────────────────────

function useStyles() {
	const { colors, isDark } = useTheme();
	return StyleSheet.create({
		outerContainer: {
			backgroundColor: colors.background,
			borderTopWidth: 1,
			borderTopColor: colors.border,
		},
		inputContainer: {
			flexDirection: "row",
			paddingHorizontal: 12,
			paddingVertical: 10,
			alignItems: "flex-end",
			gap: 6,
		},
		messageInput: {
			flex: 1,
			backgroundColor: isDark ? colors.surface : "#ffffff",
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 20,
			paddingHorizontal: 16,
			paddingVertical: Platform.OS === "android" ? 8 : 10,
			fontSize: 16,
			// Web: a set line height so one line is exactly INPUT_ROW_HEIGHT tall —
			// the browser's "normal" leaves the text off-centre in the box.
			...(Platform.OS === "web" ? { lineHeight: 20 } : null),
			color: colors.text,
			minHeight: INPUT_ROW_HEIGHT,
			maxHeight: MAX_INPUT_HEIGHT,
		},

		// ── Pending images (picked from gallery) ─────────────────────────────────
		pendingScroll: { paddingTop: 10, paddingHorizontal: 12, maxHeight: 100 },
		pendingWrapper: { marginRight: 10, position: "relative" },
		pendingImage: { width: 70, height: 70, borderRadius: 8 },
		// A picked video: its first frame, with a play mark so it reads as a clip.
		pendingPlay: {
			position: "absolute",
			top: 0,
			left: 0,
			width: 70,
			height: 70,
			alignItems: "center",
			justifyContent: "center",
		},
		removeIcon: { position: "absolute", top: -5, right: -5 },

		// ── Clipboard preview ─────────────────────────────────────────────────────
		clipboardBar: {
			flexDirection: "row",
			alignItems: "center",
			paddingHorizontal: 12,
			paddingTop: 10,
			gap: 10,
		},
		clipboardImageWrap: {
			position: "relative",
			borderRadius: 10,
			overflow: "visible",
			// Room for the ✕ to sit inside the parent's bounds. Android drops touches
			// on anything drawn outside its parent, so the negatively-offset button
			// rendered fine and was simply untappable there; the padding keeps the
			// same overhang look while leaving the button inside the hit area.
			padding: 7,
		},
		clipboardImage: { width: 64, height: 64, borderRadius: 10 },
		pasteChip: {
			position: "absolute",
			// 7 of padding + the 4 it always sat at, so the chip stays on the same
			// corner of the image it was on before.
			bottom: 11,
			left: 11,
			backgroundColor: "rgba(0,0,0,0.45)",
			borderRadius: 5,
			paddingHorizontal: 5,
			paddingVertical: 2,
		},
		pasteChipText: { fontSize: 9, fontWeight: "600", color: "#fff" },
		dismissClipboard: {
			position: "absolute",
			top: 0,
			right: 0,
			width: 20,
			height: 20,
			borderRadius: 10,
			backgroundColor: colors.surface,
			alignItems: "center",
			justifyContent: "center",
			elevation: 3,
			...shadow({
				color: "#000",
				offsetX: 0,
				offsetY: 1,
				opacity: 0.15,
				blur: 2,
			}),
		},

		// As tall as a one-line input and centred in that height, so the icons sit
		// on its middle; the row's flex-end keeps them on the last line as the
		// input grows.
		iconButton: {
			height: INPUT_ROW_HEIGHT,
			justifyContent: "center",
			paddingHorizontal: 4,
		},
		sendButton: {
			height: INPUT_ROW_HEIGHT,
			justifyContent: "center",
			paddingHorizontal: 4,
		},
		// ── Reply banner ──────────────────────────────────────────────────────────
		replyBanner: {
			flexDirection: "row",
			alignItems: "center",
			backgroundColor: colors.surface,
			paddingHorizontal: 12,
			paddingVertical: 8,
			borderBottomWidth: 1,
			borderBottomColor: colors.border,
		},
		replyBannerAccent: {
			width: 3,
			alignSelf: "stretch",
			backgroundColor: colors.primary,
			borderRadius: 2,
			marginRight: 8,
		},
		replyBannerContent: {
			flex: 1,
			justifyContent: "center",
			marginRight: 8,
		},
		replyBannerHeader: {
			flexDirection: "row",
			alignItems: "center",
			marginBottom: 2,
		},
		replyBannerSender: {
			fontSize: 12,
			fontWeight: "700",
			color: colors.primary,
		},
		replyBannerSnippet: {
			fontSize: 13,
			color: colors.textMuted,
		},
		replyBannerClose: {
			padding: 4,
		},
	});
}

// ─── Component ────────────────────────────────────────────────────────────────

const ChatInput = ({
	chatId,
	ref,
}: {
	ref: RefObject<FlatList<ChatMessageType> | null>;
	chatId: string;
}) => {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const s = useStyles();
	const {
		state: { auth },
	} = useAuth();
	const [messageText, setMessageText] = useState("");
	const selectionRef = useRef({ start: 0, end: 0 });

	// Web: grow with the text up to 5 lines (MAX_INPUT_HEIGHT), then scroll.
	useEffect(() => {
		if (Platform.OS !== "web") return;
		const el = inputRef.current as unknown as HTMLTextAreaElement | null;
		if (!el?.style) return;
		el.style.height = "auto";
		const next = Math.min(el.scrollHeight, MAX_INPUT_HEIGHT);
		el.style.height = `${Math.max(next, INPUT_ROW_HEIGHT)}px`;
		el.style.overflowY = el.scrollHeight > MAX_INPUT_HEIGHT ? "auto" : "hidden";
	}, [messageText]);
	const inputRef = useRef<TextInputInstance>(null);
	const [pendingImages, setPendingImages] = useState<
		ImagePicker.ImagePickerAsset[]
	>([]);
	const [clipboardImage, setClipboardImage] = useState<string | null>(null);
	const { clipboard, reset: resetClipboard } = useClipboard();
	const replyingMessage = useChatMessageStore((s) => s.replyingMessage[chatId]);

	useEffect(() => {
		if (replyingMessage) {
			inputRef.current?.focus();
		}
	}, [replyingMessage]);
	// ── Clipboard ──────────────────────────────────────────────────────────────

	/**
	 * Shows the copied image as soon as there is one, rather than waiting for the
	 * text input to be focused.
	 *
	 * Arriving from a job card the image is already on the clipboard, so the
	 * preview is the whole point of the screen opening — hanging it off `onFocus`
	 * alone meant it only appeared once the user tapped into the field, which is
	 * after the moment they needed it.
	 *
	 * Guarded on `clipboardImage` because `checkClipboard` writes a file per call:
	 * without it every re-render with a clipboard set would litter the cache.
	 */
	useEffect(() => {
		if (!clipboard || clipboardImage) return;
		checkClipboard();
	}, [clipboard, clipboardImage]);

	const checkClipboard = async () => {
		if (!clipboard) return;
		const base64 = clipboard.replace(/^data:image\/\w+;base64,/, "");

		// Web has no file system to write to — `writeAsStringAsync` throws there.
		// A data URI is already something the browser can show and `fetch` into a
		// blob for upload, so it stands in for the cached file.
		if (Platform.OS === "web") {
			setClipboardImage(
				clipboard.startsWith("data:")
					? clipboard
					: `data:image/png;base64,${base64}`,
			);
			return;
		}

		const cachedirectory = FileSystem.cacheDirectory;
		const path = `${cachedirectory}clipboard_${Date.now()}.png`;
		await FileSystem.writeAsStringAsync(path, base64, {
			encoding: FileSystem.EncodingType.Base64,
		});
		setClipboardImage(path); // now a proper file:// URI
	};

	/**
	 * Clears the copied image for good.
	 *
	 * Dropping only `clipboardImage` is not enough: the effect above re-runs the
	 * moment it goes null while `clipboard` still holds the image, so the preview
	 * came straight back and the ✕ looked dead. `onFocus` would have done the
	 * same on the next tap into the field.
	 *
	 * `reset()` only clears the in-app copy — the system clipboard keeps the
	 * image, so pasting it into Zalo still works.
	 */
	const handleDismissClipboard = () => {
		setClipboardImage(null);
		resetClipboard();
	};

	const handleClipboardTap = () => {
		if (!clipboardImage) return;
		// Convert data-URI → synthetic asset and add to pending
		setPendingImages((prev) => [
			...prev,
			{
				uri: clipboardImage,
				width: 0,
				height: 0,
				assetId: null,
				base64: null,
				duration: null,
				exif: null,
				fileName: "clipboard.png",
				fileSize: 0,
				mimeType: "image/png",
				type: "image",
			} as ImagePicker.ImagePickerAsset,
		]);
		setClipboardImage(null);
		resetClipboard();
	};

	// ── Gallery picker ─────────────────────────────────────────────────────────

	const { confirm, confirmElement } = useConfirm();

	const pickImages = async () => {
		const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
		if (status !== "granted") {
			confirm({
				title: t("common.permissionDeniedTitle"),
				description: t("common.galleryPermissionMessage"),
				confirmLabel: t("common.ok"),
				hideCancel: true,
			});
			return;
		}
		const result = await ImagePicker.launchImageLibraryAsync({
			// iOS: JPEG rather than HEIC, which the server does not take.
			preferredAssetRepresentationMode:
				ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
			// Photos and videos both: a video goes out as its own message, like
			// each photo does.
			mediaTypes: ["images", "videos"],
			allowsMultipleSelection: true,
			quality: 0.8,
		});
		if (result.canceled) return;
		// Each kind checked against what the server takes for it.
		const videos = keepMedia(result.assets.filter(isVideoAsset), "video");
		const images = keepMedia(
			result.assets.filter((a) => !isVideoAsset(a)),
			"image",
		);
		const sendable = videos.filter(
			(v) => !v.fileSize || v.fileSize <= MAX_VIDEO_BYTES,
		);
		if (sendable.length < videos.length) {
			Toast.show({
				type: "error",
				text1: t("components.chatInput.videoTooLargeTitle"),
				text2: t("components.chatInput.videoTooLargeBody", { size: 100 }),
			});
		}
		const picked = [...images, ...sendable];
		if (picked.length) setPendingImages((prev) => [...prev, ...picked]);
	};

	const removeImage = (uri: string) =>
		setPendingImages((prev) => prev.filter((img) => img.uri !== uri));

	// ── Send ───────────────────────────────────────────────────────────────────

	const handleSend = async () => {
		const text = messageText.trim();
		const images = [...pendingImages];
		if (!text && images.length === 0) return;

		const replying = useChatMessageStore.getState().replyingMessage[chatId];
		useChatMessageStore.getState().setReplyingMessage(chatId, null);

		// Cleared on the field itself as well as in state. On iOS the keyboard can
		// still be holding a word it has not committed (Telex, autocorrect, a
		// suggestion) when Send is tapped, and commits it right after: the field
		// then takes that as newer than the empty `value` and keeps the old text —
		// only sometimes, depending on the timing. `clear()` goes to the native
		// field and drops that pending word with it.
		inputRef.current?.clear();
		setMessageText("");
		setPendingImages([]);
		setClipboardImage(null); // dismiss clipboard preview on send
		resetClipboard();

		if (images.length > 0) {
			await Promise.all(
				images.map((asset) =>
					useChatMessageStore
						.getState()
						.post(auth!, { chatId, body: asset, ref, replyTo: replying }),
				),
			);
		}
		if (text) {
			await useChatMessageStore
				.getState()
				.post(auth!, { chatId, body: text, ref, replyTo: replying });
		}
	};

	const canSend = messageText.trim().length > 0 || pendingImages.length > 0;

	// ── Render ─────────────────────────────────────────────────────────────────
	return (
		<View surface="background" style={s.outerContainer}>
			{/* Reply preview banner */}
			{replyingMessage && (
				<View surface="surface" style={s.replyBanner}>
					<View surface="transparent" style={s.replyBannerAccent} />
					<View surface="transparent" style={s.replyBannerContent}>
						<View surface="transparent" style={s.replyBannerHeader}>
							<Reply
								size={13}
								color={colors.primary}
								style={{ marginRight: 4 }}
							/>
							<Text style={s.replyBannerSender} numberOfLines={1}>
								{t("components.chatInput.replyingTo", {
									defaultValue: "Trả lời {{name}}",
									name: replyingMessage.sender.name,
								})}
							</Text>
						</View>
						<Text style={s.replyBannerSnippet} numberOfLines={1}>
							{replyingMessage.type === "image"
								? "📷 [Hình ảnh]"
								: replyingMessage.type === "video"
									? "🎥 [Video]"
									: replyingMessage.body}
						</Text>
					</View>
					<TouchableOpacity
						onPress={() =>
							useChatMessageStore.getState().setReplyingMessage(chatId, null)
						}
						hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
						style={s.replyBannerClose}
					>
						<X size={16} color={colors.textMuted} />
					</TouchableOpacity>
				</View>
			)}

			{/* Clipboard image preview */}
			{clipboardImage && (
				<View surface="transparent" style={s.clipboardBar}>
					<Pressable
						onPress={handleClipboardTap}
						style={({ pressed }) => [
							s.clipboardImageWrap,
							{ opacity: pressed ? 0.75 : 1 },
						]}
					>
						<Image
							source={{ uri: clipboardImage }}
							style={s.clipboardImage}
							resizeMode="cover"
						/>
						<View surface="transparent" style={s.pasteChip}>
							<Text style={s.pasteChipText}>
								{t("components.chatInput.tapToPaste")}
							</Text>
						</View>
						<Pressable
							onPress={handleDismissClipboard}
							hitSlop={8}
							style={s.dismissClipboard}
						>
							<Text
								style={{
									fontSize: 10,
									fontWeight: "700",
									color: colors.textMuted,
								}}
							>
								✕
							</Text>
						</Pressable>
					</Pressable>
				</View>
			)}

			{/* Pending images (gallery picks + pasted clipboard) */}
			{pendingImages.length > 0 && (
				<ScrollView
					horizontal
					showsHorizontalScrollIndicator={false}
					style={s.pendingScroll}
				>
					{pendingImages.map((img) => (
						<View key={img.uri} surface="transparent" style={s.pendingWrapper}>
							{isVideoAsset(img) ? (
								<>
									<VideoFrameThumbnail uri={img.uri} style={s.pendingImage} />
									<View surface="transparent" style={s.pendingPlay}>
										<Play size={22} color="#fff" fill="#fff" />
									</View>
								</>
							) : (
								<Image source={{ uri: img.uri }} style={s.pendingImage} />
							)}
							<TouchableOpacity
								style={s.removeIcon}
								onPress={() => removeImage(img.uri)}
							>
								<XCircle size={20} color="red" fill="white" />
							</TouchableOpacity>
						</View>
					))}
				</ScrollView>
			)}

			{/* Input row */}
			<View surface="transparent" style={s.inputContainer}>
				<TouchableOpacity onPress={pickImages} style={s.iconButton}>
					<ImagePlus size={22} color={colors.textMuted} />
				</TouchableOpacity>

				<TextInput
					multiline
					// Web renders a <textarea>, which is two rows tall unless told
					// otherwise — the input stood taller than the buttons beside it.
					// `rows` is react-native-web's own prop, missing from RN's types
					// (its `numberOfLines` still works but logs a deprecation).
					{...(Platform.OS === "web" ? ({ rows: 1 } as object) : null)}
					ref={inputRef}
					value={messageText}
					onChangeText={setMessageText}
					onSelectionChange={(e) => {
						selectionRef.current = e.nativeEvent.selection;
					}}
					// Web: Enter sends, Ctrl/Cmd+Enter (or Shift+Enter) adds a new line.
					onKeyPress={
						Platform.OS === "web"
							? (e) => {
									const ev = e as any;
									const native = ev.nativeEvent;
									if (native.key !== "Enter" || native.isComposing) return;
									if (native.ctrlKey || native.metaKey) {
										ev.preventDefault();
										const { start, end } = selectionRef.current;
										const next =
											messageText.slice(0, start) +
											"\n" +
											messageText.slice(end);
										setMessageText(next);
										selectionRef.current = { start: start + 1, end: start + 1 };
										return;
									}
									if (native.shiftKey) return;
									ev.preventDefault();
									if (canSend) handleSend();
								}
							: undefined
					}
					onFocus={checkClipboard}
					style={s.messageInput}
					placeholder={t("components.chatInput.messagePlaceholder")}
					placeholderTextColor={colors.textMuted}
				/>

				<TouchableOpacity
					onPress={handleSend}
					style={s.sendButton}
					disabled={!canSend}
				>
					<SendHorizonal
						size={20}
						color={canSend ? colors.primary : colors.border}
					/>
				</TouchableOpacity>
			</View>
			{confirmElement}
		</View>
	);
};

export default ChatInput;
