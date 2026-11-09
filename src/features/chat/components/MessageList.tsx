import env from "@/../env";
import { MessageTypes } from "@/common/types/entity.type";
import Image, { getImageUrl } from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import CallMessage from "@/features/chat/components/CallMessage";
import { reportIdOf } from "@/features/chat/conversation-id";
import {
	fitMediaBox,
	getMediaSize,
	setMediaSize,
	subscribeMediaSizes,
} from "@/features/chat/media-size-cache";
import { useChatMessageStore } from "@/features/chat/stores/chat-room.store";
import { useChatUserStore } from "@/features/chat/stores/chat-user.store";

/** The largest a photo or video bubble is drawn; its shape decides the rest. */
const MEDIA_MAX_WIDTH = 220;
const MEDIA_MAX_HEIGHT = 320;

import * as Clipboard from "expo-clipboard";
import { Copy, Eye, Play, Reply, X } from "lucide-react-native";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import {
	ActivityIndicator,
	FlatList,
	Modal,
	Image as NativeImage,
	Pressable,
	Animated as RNAnimated,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import Toast from "react-native-toast-message";
import { noShadow, shadow } from "@/common/styles/shadow";
import VideoFrameThumbnail from "@/components/video-frame-thumbnail";
import VideoPreviewModal from "@/components/video-preview-modal";
import { useTheme } from "@/hooks/contexts/theme.context";
import DateServices, { formatDate, toDate } from "@/services/date.service";
import api from "@/utils/api";
import { ImagePreviewModal } from "../../../components/image-preview-modal";
import type { ChatMessageType, ChatRoomType } from "../stores/chat.type";

const MessageList = ({
	ref: listRef,
	chatRoom,
}: {
	ref: RefObject<FlatList<ChatMessageType> | null>;
	chatRoom: ChatRoomType;
}) => {
	const { auth } = useAuth().state;
	const { colors } = useTheme();
	const [seenDialogMessageId, setSeenDialogMessageId] = useState<string | null>(
		null,
	);
	const [actionMessage, setActionMessage] = useState<ChatMessageType | null>(
		null,
	);

	const users = useChatUserStore((state) => state.users).filter(
		(u) => u.chatId === chatRoom.id,
	);
	// Redrawn whenever a photo's or video's size is learned.
	const [, setSizesVersion] = useState(0);
	useEffect(() => subscribeMediaSizes(() => setSizesVersion((v) => v + 1)), []);
	const [previewImageUri, setPreviewImageUri] = useState<string | null>(null);
	const [previewVideoUri, setPreviewVideoUri] = useState<string | null>(null);
	const otherUsersMessages = useRef(0);

	const messages = useChatMessageStore((state) => state.messages).filter(
		(m) => m.chatId === chatRoom.id,
	);
	const styles = makeStyles(colors);

	const baseScale = useRef(new RNAnimated.Value(1)).current;
	const pinchScale = useRef(new RNAnimated.Value(1)).current;
	const lastScale = useRef(1);
	// Each photo's size, read once per file; until then its bubble is a
	// placeholder rather than the photo squeezed into a guessed shape.
	useEffect(() => {
		messages
			.filter((m) => m.type === "image")
			.forEach((m) => {
				const uri = m.body;
				if (!uri || getMediaSize(uri)) return;
				const source = getImageUrl(uri);
				if (!source) return;
				NativeImage.getSize(
					source,
					(width, height) => setMediaSize(uri, { width, height }),
					() => setMediaSize(uri, { width: 4, height: 3 }),
				);
			});
	}, [messages]);

	useEffect(() => {
		// A report's discussion has no read receipts to mark.
		if (!auth || reportIdOf(chatRoom.id)) return;
		const otherUserMessageCount = messages.filter(
			(m) => m.sender.id !== auth?.user.id,
		).length;
		if (otherUserMessageCount > otherUsersMessages.current) {
			otherUsersMessages.current = otherUserMessageCount;
			(async () => {
				await api.fetch(`${env.API_URL}/chats/${chatRoom.id}/read`, {
					method: "PATCH",
					token: auth.session.token,
				});
			})();
		}
	}, [auth, chatRoom.id, messages]);

	/** The next page up; one at a time, and none once the start is reached. */
	const loadingOlder = useRef(false);
	const loadOlder = async () => {
		if (!auth || loadingOlder.current || messages.length === 0) return;
		loadingOlder.current = true;
		try {
			await useChatMessageStore.getState().get(auth.session.token, chatRoom.id);
		} catch {
			// The request already showed why.
		} finally {
			loadingOlder.current = false;
		}
	};

	const handlePreviewOpen = (uri: string) => {
		resetPreviewScale();
		setPreviewImageUri(uri);
	};

	const resetPreviewScale = () => {
		lastScale.current = 1;
		baseScale.setValue(1);
		pinchScale.setValue(1);
	};

	const MessageList = useMemo(() => {
		return [...messages].sort(
			(a, b) => toDate(b.createdAt).getTime() - toDate(a.createdAt).getTime(),
		);
	}, [messages]);
	/** The bubble's box for a photo or video: its true shape, or null until known. */
	const mediaBox = (uri: string) => {
		const size = getMediaSize(uri);
		return size ? fitMediaBox(size, MEDIA_MAX_WIDTH, MEDIA_MAX_HEIGHT) : null;
	};
	const isAtBottomRef = useRef(true);
	const getSeenUsers = (messageCreatedAt: Date) =>
		users.filter(
			(u) =>
				u.id !== auth?.user.id &&
				u.lastReadAt &&
				toDate(u.lastReadAt) >= messageCreatedAt,
		);
	const seenDialogMessage = messages.find((m) => m.id === seenDialogMessageId);
	const seenUsers = seenDialogMessage
		? getSeenUsers(toDate(seenDialogMessage.createdAt))
		: [];
	const isGroup = chatRoom.type === "group";
	// Support replies come from whichever admin answers, so name them as in a group.
	const showSenderName = isGroup || chatRoom.type === "support";

	const handleScrollToMessage = (replyId: string) => {
		const index = MessageList.findIndex((m) => m.id === replyId);
		if (index !== -1 && listRef?.current) {
			try {
				listRef.current.scrollToIndex({
					index,
					animated: true,
					viewPosition: 0.5,
				});
			} catch {
				listRef.current.scrollToOffset({
					offset: index * 60,
					animated: true,
				});
			}
		} else {
			Toast.show({
				type: "info",
				text1: "Tin nhắn không có trong danh sách hiện tại",
			});
		}
	};

	return (
		<>
			<FlatList
				data={MessageList}
				inverted
				ref={listRef}
				onScrollToIndexFailed={(info) => {
					listRef?.current?.scrollToOffset({
						offset: info.highestMeasuredFrameIndex * 50,
						animated: true,
					});
				}}
				onScroll={(e) => {
					const offsetY = e.nativeEvent.contentOffset.y;
					isAtBottomRef.current = offsetY < 80;
				}}
				renderItem={({ item }) => {
					const isOwn = item.sender.id === auth?.user.id;

					// Call logs are not chat bubbles — they get their own centered row.
					if (item.type === MessageTypes.Calling)
						return <CallMessage message={item} isOwn={isOwn} />;

					return (
						<TouchableOpacity
							activeOpacity={0.85}
							delayLongPress={250}
							onLongPress={() => setActionMessage(item)}
							onPress={() => {
								if (isGroup && item.type !== "image" && item.type !== "video")
									setSeenDialogMessageId(item.id);
							}}
						>
							<View
								surface="transparent"
								style={[
									styles.messageBubbleContainer,
									isOwn && styles.messageBubbleContainerOwn,
								]}
							>
								{!isOwn && (
									<Image
										source={item.sender.image}
										style={styles.messageSenderAvatar}
									/>
								)}

								<View surface="transparent" style={styles.messageBubbleWrapper}>
									{showSenderName && !isOwn && (
										<Text style={styles.messageSenderName}>
											{item.sender.name}
										</Text>
									)}

									<View
										surface="transparent"
										style={[
											styles.messageBubble,
											isOwn && styles.messageBubbleOwn,
											(item.type === "image" || item.type === "video") &&
												styles.messageBubbleImage,
											isOwn && !item.isSent && styles.messageBubbleUnsent,
										]}
									>
										{item.replyTo && (
											<TouchableOpacity
												activeOpacity={0.7}
												onPress={() => handleScrollToMessage(item.replyTo!.id)}
												style={[
													styles.replyQuoteBox,
													isOwn
														? styles.replyQuoteBoxOwn
														: styles.replyQuoteBoxOther,
													(item.type === "image" || item.type === "video") &&
														styles.replyQuoteBoxMedia,
												]}
											>
												<View
													surface="transparent"
													style={styles.replyQuoteContent}
												>
													<Text
														style={styles.replyQuoteSender}
														numberOfLines={1}
													>
														{item.replyTo.sender.name}
													</Text>
													<Text style={styles.replyQuoteBody} numberOfLines={1}>
														{item.replyTo.type === "image"
															? "📷 Hình ảnh"
															: item.replyTo.type === "video"
																? "🎥 Video"
																: item.replyTo.body}
													</Text>
												</View>
											</TouchableOpacity>
										)}

										{item.type === "image" ? (
											<View surface="transparent">
												<Pressable onPress={() => handlePreviewOpen(item.body)}>
													{mediaBox(item.body) ? (
														<Image
															source={item.body}
															style={[
																styles.messageImage,
																mediaBox(item.body),
																isOwn &&
																	!item.isSent &&
																	styles.messageImageUnsent,
															]}
														/>
													) : (
														// Its shape is not known yet: a placeholder, not
														// the photo squeezed into a guessed box.
														<View
															surface="transparent"
															style={[styles.messageImage, styles.mediaPending]}
														>
															<ActivityIndicator
																size="small"
																color={colors.textMuted}
															/>
														</View>
													)}
												</Pressable>
												{isOwn && !item.isSent && (
													<View
														surface="transparent"
														style={styles.imageLoadingOverlay}
													>
														<ActivityIndicator size="small" color="#fff" />
													</View>
												)}
											</View>
										) : item.type === "video" ? (
											// The first frame with a play mark; tapped, it plays in
											// the same player as application-form videos. Not
											// playable until it has finished uploading.
											<View surface="transparent">
												<Pressable
													disabled={isOwn && !item.isSent}
													onPress={() => setPreviewVideoUri(item.body)}
													accessibilityRole="button"
												>
													<VideoFrameThumbnail
														uri={item.body}
														onSize={(size) => setMediaSize(item.body, size)}
														style={[
															styles.messageImage,
															styles.messageVideo,
															// The clip's own shape once its first frame is in.
															mediaBox(item.body),
															isOwn &&
																!item.isSent &&
																styles.messageImageUnsent,
														]}
													/>
													<View
														surface="transparent"
														style={styles.videoPlayOverlay}
													>
														<View
															surface="transparent"
															style={styles.videoPlayButton}
														>
															<Play size={22} color="#fff" fill="#fff" />
														</View>
													</View>
												</Pressable>
												{isOwn && !item.isSent && (
													<View
														surface="transparent"
														style={styles.imageLoadingOverlay}
													>
														<ActivityIndicator size="small" color="#fff" />
													</View>
												)}
											</View>
										) : (
											<Text style={styles.messageBody}>{item.body}</Text>
										)}
										<View surface="transparent" style={styles.messageFooter}>
											<Text
												style={[
													styles.messageTime,
													(item.type === "image" || item.type === "video") &&
														styles.messageTimeOverlay,
												]}
											>
												{DateServices.format({
													date: toDate(item.createdAt),
													template: "time",
												})}
											</Text>
										</View>
									</View>
								</View>
							</View>
						</TouchableOpacity>
					);
				}}
				keyExtractor={(item) => item.id}
				contentContainerStyle={styles.messagesContainer}
				// Inverted: the end is the top, so this is "older messages, please".
				onEndReached={loadOlder}
				onEndReachedThreshold={0.3}
			/>

			<ImagePreviewModal
				uri={previewImageUri}
				onClose={() => setPreviewImageUri(null)}
			/>
			<VideoPreviewModal
				uri={previewVideoUri}
				onClose={() => setPreviewVideoUri(null)}
			/>
			{isGroup && seenDialogMessageId && (
				<TouchableOpacity
					style={styles.seenOverlay}
					onPress={() => setSeenDialogMessageId(null)}
					activeOpacity={1}
				>
					<View surface="surface" style={styles.seenDialog}>
						<Text variant="subheading" style={styles.seenDialogTitle}>
							Seen by {seenUsers.length}
						</Text>
						{seenUsers.length === 0 ? (
							<Text variant="muted" style={styles.seenDialogEmpty}>
								No one has seen this yet
							</Text>
						) : (
							seenUsers.map((u) => (
								<View
									surface="transparent"
									key={u.id}
									style={styles.seenDialogUser}
								>
									<Image source={u.image} style={styles.seenDialogAvatar} />
									<View surface="transparent">
										<Text variant="default" style={styles.seenDialogName}>
											{u.name}
										</Text>
										<Text variant="caption">
											{formatDate({ date: u.lastReadAt, template: "time" })}
										</Text>
									</View>
								</View>
							))
						)}
					</View>
				</TouchableOpacity>
			)}

			{actionMessage && (
				<Modal
					transparent
					animationType="fade"
					visible={!!actionMessage}
					onRequestClose={() => setActionMessage(null)}
				>
					<TouchableOpacity
						style={styles.actionOverlay}
						activeOpacity={1}
						onPress={() => setActionMessage(null)}
					>
						<TouchableOpacity
							activeOpacity={1}
							style={styles.actionSheet}
							onPress={(e) => e.stopPropagation()}
						>
							<View surface="transparent" style={styles.actionHeader}>
								<Text style={styles.actionHeaderTitle} numberOfLines={1}>
									{actionMessage.type === "image"
										? "Hình ảnh"
										: actionMessage.type === "video"
											? "Video"
											: actionMessage.body}
								</Text>
								<TouchableOpacity
									hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
									onPress={() => setActionMessage(null)}
								>
									<X size={18} color={colors.textMuted} />
								</TouchableOpacity>
							</View>

							{/* Trả lời (Reply) */}
							<TouchableOpacity
								style={styles.actionItem}
								onPress={() => {
									useChatMessageStore
										.getState()
										.setReplyingMessage(chatRoom.id, actionMessage);
									setActionMessage(null);
								}}
							>
								<Reply size={20} color={colors.primary} />
								<Text style={styles.actionItemText}>Trả lời</Text>
							</TouchableOpacity>

							{/* Sao chép (Copy) if text */}
							{actionMessage.type === "text" && (
								<TouchableOpacity
									style={styles.actionItem}
									onPress={async () => {
										await Clipboard.setStringAsync(actionMessage.body);
										Toast.show({
											type: "success",
											text1: "Đã sao chép tin nhắn",
										});
										setActionMessage(null);
									}}
								>
									<Copy size={20} color={colors.text} />
									<Text style={styles.actionItemText}>Sao chép</Text>
								</TouchableOpacity>
							)}

							{/* Người đã xem (Seen by) if group */}
							{isGroup && (
								<TouchableOpacity
									style={styles.actionItem}
									onPress={() => {
										setSeenDialogMessageId(actionMessage.id);
										setActionMessage(null);
									}}
								>
									<Eye size={20} color={colors.text} />
									<Text style={styles.actionItemText}>Người đã xem</Text>
								</TouchableOpacity>
							)}
						</TouchableOpacity>
					</TouchableOpacity>
				</Modal>
			)}
		</>
	);
};

export default MessageList;

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"]) =>
	StyleSheet.create({
		messagesContainer: {
			padding: 16,
		},
		messageBubbleContainer: {
			flexDirection: "row",
			marginBottom: 16,
			alignItems: "flex-start",
		},
		messageBubbleContainerOwn: {
			flexDirection: "row-reverse",
		},
		messageSenderAvatar: {
			width: 32,
			height: 32,
			borderRadius: 16,
			marginRight: 8,
		},
		messageBubbleWrapper: {
			flex: 1,
			maxWidth: "75%",
		},
		messageSenderName: {
			fontSize: 12,
			fontWeight: "600",
			color: colors.warning,
			marginBottom: 4,
		},
		messageBubble: {
			backgroundColor: colors.surface,
			borderRadius: 12,
			padding: 12,
			maxWidth: "75%",
			alignSelf: "flex-start",
			...shadow({
				color: "#000",
				offsetX: 0,
				offsetY: 1,
				opacity: 0.1,
				blur: 2,
				elevation: 2,
			}),
		},
		messageBubbleOwn: {
			backgroundColor: colors.primarySubtle,
			alignSelf: "flex-end",
		},
		messageBubbleImage: {
			padding: 4,
			backgroundColor: "transparent",
			...noShadow,
			width: 220,
		},
		messageBubbleUnsent: {
			opacity: 0.6,
		},
		messageBody: {
			fontSize: 14,
			color: colors.text,
			marginBottom: 4,
		},
		messageFooter: {
			flexDirection: "row",
			alignItems: "center",
			justifyContent: "flex-end",
			gap: 4,
			marginTop: 2,
		},
		messageTime: {
			fontSize: 10,
			color: colors.textMuted,
		},
		messageTimeOverlay: {
			color: "#fff",
			position: "absolute",
			bottom: 8,
			right: 8,
			backgroundColor: "rgba(0,0,0,0.35)",
			paddingHorizontal: 5,
			paddingVertical: 2,
			borderRadius: 6,
			overflow: "hidden",
		},
		messageImage: {
			borderRadius: 10,
		},
		messageImageUnsent: {
			opacity: 0.5,
		},
		mediaPending: {
			width: MEDIA_MAX_WIDTH,
			height: 160,
			alignItems: "center",
			justifyContent: "center",
			backgroundColor: colors.border,
		},
		// A clip's size is unknown until it plays, so every one gets the same
		// landscape frame rather than jumping when its first frame decodes.
		messageVideo: {
			width: 212,
			height: 160,
			overflow: "hidden",
		},
		videoPlayOverlay: {
			...StyleSheet.absoluteFill,
			justifyContent: "center",
			alignItems: "center",
		},
		videoPlayButton: {
			width: 48,
			height: 48,
			borderRadius: 24,
			backgroundColor: "rgba(0,0,0,0.45)",
			justifyContent: "center",
			alignItems: "center",
			paddingLeft: 3,
		},
		imageLoadingOverlay: {
			...StyleSheet.absoluteFill,
			backgroundColor: "rgba(0,0,0,0.35)",
			borderRadius: 10,
			justifyContent: "center",
			alignItems: "center",
		},
		// Seen dialog
		seenOverlay: {
			...StyleSheet.absoluteFill,
			backgroundColor: "rgba(0,0,0,0.4)",
			justifyContent: "center",
			alignItems: "center",
		},
		seenDialog: {
			borderRadius: 16,
			padding: 20,
			width: "80%",
			maxHeight: "60%",
		},
		seenDialogTitle: {
			marginBottom: 16,
		},
		seenDialogEmpty: {
			textAlign: "center",
			paddingVertical: 8,
		},
		seenDialogUser: {
			flexDirection: "row",
			alignItems: "center",
			marginBottom: 12,
			gap: 10,
		},
		seenDialogAvatar: {
			width: 36,
			height: 36,
			borderRadius: 18,
		},
		seenDialogName: {
			fontWeight: "600",
		},
		// Quote preview inside message bubble
		replyQuoteBox: {
			flexDirection: "row",
			borderRadius: 8,
			paddingVertical: 5,
			paddingHorizontal: 8,
			marginBottom: 6,
			alignSelf: "stretch",
			borderLeftWidth: 3,
			borderLeftColor: colors.primary,
		},
		replyQuoteBoxOwn: {
			backgroundColor: "rgba(0,0,0,0.06)",
		},
		replyQuoteBoxOther: {
			backgroundColor: "rgba(0,0,0,0.04)",
		},
		replyQuoteBoxMedia: {
			backgroundColor: colors.surface,
			...shadow({
				color: "#000",
				offsetX: 0,
				offsetY: 1,
				opacity: 0.1,
				blur: 2,
				elevation: 1,
			}),
		},
		replyQuoteContent: {
			flex: 1,
			justifyContent: "center",
			marginLeft: 6,
		},
		replyQuoteSender: {
			fontSize: 11,
			fontWeight: "700",
			marginBottom: 1,
			color: colors.primary,
		},
		replyQuoteBody: {
			fontSize: 12,
			color: colors.textMuted,
		},
		// Message action sheet
		actionOverlay: {
			...StyleSheet.absoluteFill,
			backgroundColor: "rgba(0,0,0,0.4)",
			justifyContent: "flex-end",
		},
		actionSheet: {
			backgroundColor: colors.surface,
			borderTopLeftRadius: 20,
			borderTopRightRadius: 20,
			paddingHorizontal: 20,
			paddingTop: 16,
			paddingBottom: 32,
			gap: 4,
			...shadow({
				color: "#000",
				offsetX: 0,
				offsetY: -2,
				opacity: 0.1,
				blur: 8,
				elevation: 8,
			}),
		},
		actionHeader: {
			flexDirection: "row",
			alignItems: "center",
			justifyContent: "space-between",
			paddingBottom: 12,
			borderBottomWidth: 1,
			borderBottomColor: colors.border,
			marginBottom: 4,
		},
		actionHeaderTitle: {
			fontSize: 13,
			fontWeight: "600",
			color: colors.textMuted,
			flex: 1,
		},
		actionItem: {
			flexDirection: "row",
			alignItems: "center",
			paddingVertical: 12,
			gap: 12,
		},
		actionItemText: {
			fontSize: 15,
			fontWeight: "500",
			color: colors.text,
		},
	});
