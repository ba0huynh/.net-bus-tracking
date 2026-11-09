import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import {
	Bell,
	Camera,
	Check,
	ChevronLeft,
	ChevronRight,
	Link2,
	LogOut,
	MessageSquareLock,
	Save,
	Trash2,
	Users,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Pressable,
	ScrollView,
	StyleSheet,
	Switch,
	TextInput,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { keepMedia } from "@/common/functions/keep-media";
import useConfirm from "@/components/modals/use-confirm";
import LoadingScreen from "@/components/screens/Loading";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import { useSavedSwitch } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import type { ChatRoomType } from "@/features/chat/stores/chat.type";
import { useChatRoomStore } from "@/features/chat/stores/chat-room.store";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * A chat's settings, as a page of its own — `/chat/:chatId/settings`. Choosing
 * who may send and the invite link are pages under it, so the back button goes
 * one step at a time.
 */
export default function ChatSettingsView() {
	const { chatId } = useLocalSearchParams<{ chatId: string }>();
	const { auth } = useAuth().state;
	const chat = useChatRoomStore((state) => state.chats).find(
		(c) => c.id === chatId,
	);

	// Opened straight from an address (a refreshed page, a link): the chat is not
	// in the list yet, so it is read.
	useEffect(() => {
		if (chat || !auth || !chatId) return;
		useChatRoomStore
			.getState()
			.getByChatId(auth.session.token, chatId)
			.catch(() => (router.canGoBack() ? router.back() : router.replace("/")));
	}, [chat, auth, chatId]);

	if (!chat) return <LoadingScreen />;
	return <ChatSettings chat={chat} />;
}

function ChatSettings({ chat }: { chat: ChatRoomType }) {
	/** Back to where the settings were opened from. */
	const close = () =>
		router.canGoBack() ? router.back() : router.replace(`/chat/${chat.id}`);
	/** The chat is gone for this person (left or deleted): to the list, not back to it. */
	const leaveToList = () => router.replace("/(tabs)/chat");
	const { auth } = useAuth().state;
	const { colors } = useTheme();
	const { t } = useTranslation();
	const insets = useSafeAreaInsets();

	const isOwner = chat.ownerId === auth?.user.id;
	const isGroup = chat.type === "group";
	/** The owner and the admins may invite people with a link. */
	const canInvite = isGroup && (isOwner || chat.role === "admin");
	const openOtherUserProfile = () => {
		if (chat.otherUserId) router.push(`/employers/${chat.otherUserId}`);
	};

	const [editedName, setEditedName] = useState(chat.name ?? "");
	const [image, setImage] = useState<
		ImagePicker.ImagePickerAsset | undefined | null
	>(undefined);
	const [isSaving, setIsSaving] = useState(false);

	const isDirty = editedName.trim() !== chat.name || image;
	const [isSavingSendRule, setIsSavingSendRule] = useState(false);

	/**
	 * Saved at once, like the send rule. Everyone's own choice, not only the
	 * owner's. The switch moves with the tap and is never disabled while saving —
	 * see useSavedSwitch: the store only changes once the server has answered,
	 * which made an iOS switch snap back and then jump forward.
	 */
	const [notificationsOn, onNotificationsChange] = useSavedSwitch(
		chat.notificationsEnabled,
		async (enabled) =>
			!!auth &&
			useChatRoomStore.getState().setNotifications({
				chatId: chat.id,
				enabled,
				token: auth.session.token,
			}),
	);
	const onlySelectedCanSend =
		chat.rightToSendMessages === "admin" || chat.onlyOwnerCanSend;

	/** Saved at once, like any choice — not with the name and photo. */
	const handleSendMode = async (mode: "member" | "admin") => {
		if (!auth || isSavingSendRule) return;
		if ((mode === "admin") === onlySelectedCanSend) return;
		setIsSavingSendRule(true);
		try {
			await useChatRoomStore.getState().setSendMode({
				chatId: chat.id,
				mode,
				token: auth.session.token,
			});
		} finally {
			setIsSavingSendRule(false);
		}
	};
	const { confirm, confirmElement } = useConfirm();

	const handlePickImage = async () => {
		const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
		if (!permission.granted) {
			confirm({
				title: t("common.permissionDeniedTitle"),
				description: t("common.mediaPermissionMessage"),
				confirmLabel: t("common.ok"),
				hideCancel: true,
			});
			return;
		}
		const result = await ImagePicker.launchImageLibraryAsync({
			// iOS: JPEG rather than HEIC, which the server does not take.
			preferredAssetRepresentationMode:
				ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
			mediaTypes: ImagePicker.MediaTypeOptions.Images,
			allowsEditing: true,
			aspect: [1, 1],
			quality: 0.8,
		});
		if (!result.canceled) {
			const [picked] = keepMedia(result.assets);
			if (picked) setImage(picked);
		}
	};

	const handleSave = async () => {
		if (!isDirty || isSaving || !auth) return;
		setIsSaving(true);
		try {
			await useChatRoomStore.getState().patch({
				chatId: chat.id,
				patch: { image, name: editedName.trim() },
				token: auth.session.token,
			});
			close();
		} finally {
			setIsSaving(false);
		}
	};

	const handleLeaveGroup = () => {
		if (!auth) return;
		confirm({
			title: t("screens.chat.leaveGroupTitle"),
			description: t("screens.chat.leaveGroupMessage"),
			cancelLabel: t("common.cancel"),
			confirmLabel: t("screens.chat.leave"),
			variant: "destructive",
			onConfirm: async () => {
				await useChatRoomStore
					.getState()
					.delete({ chatId: chat.id, token: auth.session.token });
				leaveToList();
			},
		});
	};

	const handleDeleteGroup = () => {
		if (!auth) return;
		confirm({
			title: t("screens.chat.deleteGroupTitle"),
			description: t("screens.chat.deleteGroupMessage"),
			cancelLabel: t("common.cancel"),
			confirmLabel: t("screens.chat.delete"),
			variant: "destructive",
			onConfirm: async () => {
				await useChatRoomStore
					.getState()
					.delete({ chatId: chat.id, token: auth.session.token });
				leaveToList();
			},
		});
	};

	return (
		<View style={styles.page}>
			<View
				surface="transparent"
				style={[styles.header, { paddingTop: insets.top + 8 }]}
			>
				<Button
					onPress={close}
					variant="ghost"
					size="icon"
					style={styles.headerButton}
					icon={<ChevronLeft size={24} color={colors.primary} />}
				/>
				<Text variant="subheading" style={styles.headerTitle} numberOfLines={1}>
					{t("screens.chat.settings")}
				</Text>
				<View surface="transparent" style={styles.headerButton} />
			</View>

			<ScrollView
				contentContainerStyle={[
					styles.container,
					{ paddingBottom: insets.bottom + 16 },
				]}
			>
				{/* Avatar + name — read-only for private, editable for group owner */}
				{isGroup && isOwner && (
					<View surface="transparent" style={styles.editSection}>
						{/* Avatar picker */}
						<Pressable onPress={handlePickImage} style={styles.avatarWrap}>
							<Image source={image?.uri || chat.image} style={styles.avatar} />
							<View
								surface="transparent"
								style={[
									styles.cameraOverlay,
									{ backgroundColor: colors.primary },
								]}
							>
								<Camera size={12} color="#fff" />
							</View>
						</Pressable>

						{/* Name input */}
						<View surface="transparent" style={styles.nameInputWrap}>
							<TextInput
								value={editedName}
								onChangeText={setEditedName}
								style={[
									styles.nameInput,
									{
										color: colors.text,
										borderColor: colors.border,
										backgroundColor: colors.background,
									},
								]}
								placeholder={t("screens.chat.chatNamePlaceholder")}
								placeholderTextColor={colors.textMuted}
								maxLength={80}
							/>
						</View>

						{/* Save */}
						<Pressable
							onPress={handleSave}
							disabled={!isDirty || isSaving}
							style={({ pressed }) => [
								styles.saveButton,
								{ backgroundColor: isDirty ? colors.primary : colors.border },
								pressed && isDirty && styles.rowPressed,
							]}
						>
							{isSaving ? (
								<ActivityIndicator size="small" color="#fff" />
							) : (
								<Save size={18} color="#fff" />
							)}
						</Pressable>
					</View>
				)}

				{/* Read-only avatar + name for private chats */}
				{!isGroup && (
					<Pressable
						onPress={openOtherUserProfile}
						disabled={!chat.otherUserId}
						accessibilityRole="button"
						accessibilityLabel={chat.name ?? undefined}
						style={({ pressed }) => [
							styles.editSection,
							pressed && styles.rowPressed,
						]}
					>
						{/* Avatar */}
						<View style={styles.avatarWrap}>
							<Image source={chat.image} style={styles.avatar} />
						</View>

						{/* Name display */}
						<View surface="transparent" style={styles.nameInputWrap}>
							<Text
								variant="default"
								style={{ fontSize: 16, fontWeight: "500" }}
							>
								{chat.name}
							</Text>
						</View>
					</Pressable>
				)}

				<View
					surface="transparent"
					style={[styles.divider, { backgroundColor: colors.border }]}
				/>

				{/* Invite people with a link: owner and admins */}
				{canInvite && (
					<>
						<Pressable
							onPress={() => router.push(`/chat/${chat.id}/settings/invite`)}
							style={({ pressed }) => [
								styles.row,
								pressed && styles.rowPressed,
							]}
						>
							<View
								surface="transparent"
								style={[
									styles.iconWrap,
									{ backgroundColor: colors.primaryMuted },
								]}
							>
								<Link2 size={18} color={colors.primary} />
							</View>
							<View surface="transparent" style={{ flex: 1, gap: 2 }}>
								<Text style={styles.rowLabel}>
									{t("screens.chat.invite.row")}
								</Text>
								<Text variant="muted" style={{ fontSize: 12 }}>
									{t("screens.chat.invite.rowHint")}
								</Text>
							</View>
							<ChevronRight size={18} color={colors.textMuted} />
						</Pressable>
						<View
							surface="transparent"
							style={[styles.divider, { backgroundColor: colors.border }]}
						/>
					</>
				)}

				{/* A push for new messages: every member's own choice, in a group or
            a private chat */}
				<Pressable
					onPress={() => onNotificationsChange(!notificationsOn)}
					accessibilityRole="switch"
					accessibilityState={{ checked: notificationsOn }}
					style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
				>
					<View
						surface="transparent"
						style={[
							styles.iconWrap,
							{ backgroundColor: colors.primaryMuted },
						]}
					>
						<Bell size={18} color={colors.primary} />
					</View>
					<View surface="transparent" style={{ flex: 1, gap: 2 }}>
						<Text style={styles.rowLabel}>
							{t("screens.chat.notifications")}
						</Text>
						<Text variant="muted" style={{ fontSize: 12 }}>
							{t("screens.chat.notificationsHint")}
						</Text>
					</View>
					<Switch value={notificationsOn} pointerEvents="none" />
				</Pressable>
				<View
					surface="transparent"
					style={[styles.divider, { backgroundColor: colors.border }]}
				/>

				{/* Who may send: everyone, or only selected people (the owner and admins) */}
				{isGroup && isOwner && (
					<>
						<View surface="transparent" style={styles.row}>
							<View
								surface="transparent"
								style={[
									styles.iconWrap,
									{ backgroundColor: colors.primaryMuted },
								]}
							>
								<MessageSquareLock size={18} color={colors.primary} />
							</View>
							<Text style={styles.rowLabel}>{t("screens.chat.sendWho")}</Text>
						</View>
						<SendOption
							label={t("screens.chat.sendEveryone")}
							hint={t("screens.chat.sendEveryoneHint")}
							selected={!onlySelectedCanSend}
							disabled={isSavingSendRule}
							onPress={() => handleSendMode("member")}
						/>
						<SendOption
							label={t("screens.chat.sendSelected")}
							hint={t("screens.chat.sendSelectedHint")}
							selected={onlySelectedCanSend}
							disabled={isSavingSendRule}
							onPress={() => handleSendMode("admin")}
						/>
						{onlySelectedCanSend && (
							<Pressable
								onPress={() => router.push(`/chat/${chat.id}/settings/senders`)}
								style={({ pressed }) => [
									styles.row,
									styles.pickRow,
									{ borderColor: colors.border },
									pressed && styles.rowPressed,
								]}
							>
								<Users size={18} color={colors.primary} />
								<Text
									style={[styles.rowLabel, { flex: 1, color: colors.primary }]}
								>
									{t("screens.chat.chooseSenders")}
								</Text>
								<ChevronRight size={18} color={colors.textMuted} />
							</Pressable>
						)}
						<View
							surface="transparent"
							style={[styles.divider, { backgroundColor: colors.border }]}
						/>
					</>
				)}

				{/* Group owner actions */}
				{/* {isGroup && isOwner && (
          <>
            <Pressable
              onPress={() => {
                onVisibleChange(false);
              }}
              style={({ pressed }) => [
                styles.row,
                pressed && styles.rowPressed,
              ]}
            >
              <View
                surface="transparent"
                style={[
                  styles.iconWrap,
                  { backgroundColor: colors.primaryMuted },
                ]}
              >
                <UserMinus size={18} color={colors.primary} />
              </View>
              <Text style={styles.rowLabel}>
                {t("screens.chat.manageMembers")}
              </Text>
            </Pressable>

            <View
              surface="transparent"
              style={[styles.divider, { backgroundColor: colors.border }]}
            />
          </>
        )} */}

				{/* Leave group (non-owner) */}
				{isGroup && !isOwner && (
					<Pressable
						onPress={handleLeaveGroup}
						style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
					>
						<View
							surface="transparent"
							style={[styles.iconWrap, styles.dangerIconWrap]}
						>
							<LogOut size={18} color={colors.danger} />
						</View>
						<Text style={[styles.rowLabel, { color: colors.danger }]}>
							{t("screens.chat.leaveGroup")}
						</Text>
					</Pressable>
				)}

				{/* Delete group (owner) */}
				{isGroup && isOwner && (
					<Pressable
						onPress={handleDeleteGroup}
						style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
					>
						<View
							surface="transparent"
							style={[styles.iconWrap, styles.dangerIconWrap]}
						>
							<Trash2 size={18} color={colors.danger} />
						</View>
						<Text style={[styles.rowLabel, { color: colors.danger }]}>
							{t("screens.chat.deleteGroup")}
						</Text>
					</Pressable>
				)}

				{/* Private chats show only the notification switch for now: "Delete
            conversation" had nothing behind it — it only closed the page. */}
			</ScrollView>
			{confirmElement}
		</View>
	);
}

/** One choice of the send rule: a round tick, a label and what it means. */
function SendOption({
	label,
	hint,
	selected,
	disabled,
	onPress,
}: {
	label: string;
	hint: string;
	selected: boolean;
	disabled: boolean;
	onPress: () => void;
}) {
	const { colors } = useTheme();
	return (
		<Pressable
			onPress={onPress}
			disabled={disabled}
			accessibilityRole="radio"
			accessibilityState={{ selected, disabled }}
			style={({ pressed }) => [styles.option, pressed && styles.rowPressed]}
		>
			<View
				surface="transparent"
				style={[
					styles.radio,
					{ borderColor: selected ? colors.primary : colors.border },
					selected && { backgroundColor: colors.primary },
				]}
			>
				{selected && <Check size={13} color="#fff" />}
			</View>
			<View surface="transparent" style={{ flex: 1, gap: 2 }}>
				<Text style={styles.rowLabel}>{label}</Text>
				<Text variant="muted" style={{ fontSize: 12 }}>
					{hint}
				</Text>
			</View>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	page: { flex: 1 },
	header: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 8,
		paddingBottom: 8,
	},
	headerButton: { width: 44 },
	headerTitle: { flex: 1, textAlign: "center", fontSize: 16 },
	container: {
		paddingHorizontal: 16,
		paddingTop: 8,
		gap: 4,
	},
	titleBar: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingVertical: 10,
	},
	titleText: {
		fontSize: 16,
		fontWeight: "600",
	},
	closeButton: {
		width: 26,
		height: 26,
		borderRadius: 13,
		alignItems: "center",
		justifyContent: "center",
	},
	editSection: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		paddingVertical: 12,
	},
	avatarWrap: {
		position: "relative",
		width: 52,
		height: 52,
	},
	avatar: {
		width: 52,
		height: 52,
		borderRadius: 26,
	},
	avatarPlaceholder: {
		width: 52,
		height: 52,
		borderRadius: 26,
	},
	cameraOverlay: {
		position: "absolute",
		bottom: 0,
		right: 0,
		width: 20,
		height: 20,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 2,
		borderColor: "#fff",
	},
	nameInputWrap: {
		flex: 1,
	},
	nameInput: {
		height: 44,
		borderWidth: 1,
		borderRadius: 10,
		paddingHorizontal: 12,
		fontSize: 15,
	},
	saveButton: {
		width: 44,
		height: 44,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
	},
	divider: {
		height: StyleSheet.hairlineWidth,
		marginVertical: 8,
	},
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
		paddingVertical: 12,
		paddingHorizontal: 4,
		borderRadius: 10,
	},
	rowPressed: {
		opacity: 0.6,
	},
	iconWrap: {
		width: 36,
		height: 36,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
	},
	dangerIconWrap: {
		backgroundColor: "#FEF2F2",
	},
	rowLabel: {
		fontSize: 16,
	},
	option: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
		paddingVertical: 10,
		paddingLeft: 8,
		paddingRight: 4,
	},
	radio: {
		width: 22,
		height: 22,
		borderRadius: 11,
		borderWidth: 2,
		alignItems: "center",
		justifyContent: "center",
	},
	pickRow: {
		borderWidth: 1,
		marginTop: 6,
		paddingHorizontal: 12,
	},
});
