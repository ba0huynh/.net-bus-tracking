import { router } from "expo-router";
import {
	ChevronLeft,
	LifeBuoy,
	Phone,
	PhoneOff,
	Settings2 } from "lucide-react-native";
import { useRef, useState } from "react";
import {
	type FlatList,
	KeyboardAvoidingView,
	Linking, 
	StyleSheet,
	useWindowDimensions } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ConfirmModal } from "@/components/modals/Confirm";
import LoadingScreen from "@/components/screens/Loading";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import ChatDisabledBanner from "@/features/chat/components/ChatDisabledBanner";
import ChatInput from "@/features/chat/components/ChatInput";
import MessageListBody from "@/features/chat/components/MessageList";
import type { ChatMessageType } from "@/features/chat/stores/chat.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import useChatRoomView from "./chat-room-view.hook";

export default function ChatRoomView({
	chatId: chatIdProp,
	embedded = false }: {
	/** Which room to show; defaults to the one in the route. */
	chatId?: string;
	/** Shown inside the split web layout: no back button, no safe-area insets. */
	embedded?: boolean;
} = {}) {
	const { t } = useTranslate("screens.chat.");
	const { t: tCall } = useTranslate("view:chatCall.");
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();
	const { isIOS } = usePlatform();
	const listRef = useRef<FlatList<ChatMessageType>>(null);
	/** Explaining why the call button is struck through. */
	const [showCallDisabled, setShowCallDisabled] = useState(false);
	const {
		chatId,
		chatRoom,
		isGroup,
		isSupport,
		isLoading,
		showMicrophoneDenied,
		setShowMicrophoneDenied,
		handleStartCall,
		handleBack } = useChatRoomView(chatIdProp);

	if (isLoading || !chatRoom) return <LoadingScreen />;

	return (
		<View
			style={[
				styles.container,
				{ paddingBottom: embedded ? 0 : insets.bottom },
			]}
		>
			<KeyboardAvoidingView
				style={styles.container}
				behavior={isIOS ? "padding" : undefined}
			>
				<View style={styles.container}>
					{/* Header */}
					<View
						surface="transparent"
						style={[
							styles.header,
							{
								borderBottomColor: colors.border,
								paddingTop: (embedded ? 0 : isDesktop ? 12 : insets.top) + 8,
								paddingHorizontal: isDesktop ? 16 : 8,
								paddingBottom: isDesktop ? 12 : 10 },
						]}
					>
						{!embedded && (
							<Button
								onPress={handleBack}
								variant="ghost"
								size="icon"
								style={styles.headerButton}
								icon={<ChevronLeft size={24} color={colors.primary} />}
							/>
						)}

						<Image source={chatRoom.image} style={styles.avatar} />

						<View surface="transparent" style={styles.headerInfo}>
							<Text variant="label" style={styles.headerName} numberOfLines={1}>
								{chatRoom.name}
							</Text>
							{isGroup && (
								<Text variant="muted" style={styles.headerSub}>
									{t("groupChat")}
								</Text>
							)}
							{isSupport && (
								<Text variant="muted" style={styles.headerSub}>
									{t("supportChat")}
								</Text>
							)}
						</View>

						{/* Shown either way rather than hidden when calls are
                            off: a missing button reads as a broken screen,
                            while a struck-through one says the call is not
                            available and can explain why when tapped. */}
						{/* The ticket this conversation is about. */}
						{isSupport && !!chatRoom.supportTicketId && (
							<Button
								onPress={() =>
									router.push(`/support/${chatRoom.supportTicketId}`)
								}
								variant="ghost"
								size="icon"
								accessibilityLabel={t("viewSupportTicket")}
								style={styles.headerButton}
								icon={<LifeBuoy size={20} color={colors.primary} />}
							/>
						)}

						{/* No calls in support chats — hidden, not struck
                            through: nobody turned them off. */}
						{!isGroup && !isSupport && (
							<Button
								onPress={
									chatRoom.allowToCall
										? handleStartCall
										: () => setShowCallDisabled(true)
								}
								variant="ghost"
								size="icon"
								accessibilityLabel={tCall(
									chatRoom.allowToCall ? "call" : "callUnavailable",
								)}
								style={styles.headerButton}
								icon={
									chatRoom.allowToCall ? (
										<Phone size={20} color={colors.primary} />
									) : (
										<PhoneOff size={20} color={colors.textMuted} />
									)
								}
							/>
						)}

						{/* Groups and private chats; a support chat has
                            nothing to set. */}
						{!isSupport && (
							<Button
								onPress={() => router.push(`/chat/${chatId}/settings`)}
								variant="ghost"
								size="icon"
								style={styles.headerButton}
								icon={<Settings2 size={20} color={colors.textMuted} />}
							/>
						)}
					</View>

					{/* Messages */}
					<MessageListBody ref={listRef} chatRoom={chatRoom} />

					{chatRoom.allowToMessage ? (
						<ChatInput ref={listRef} chatId={chatId} />
					) : (
						<ChatDisabledBanner
							type={chatRoom.type}
							disabledBy={chatRoom.messageDisabledBy ?? null}
						/>
					)}
				</View>
			</KeyboardAvoidingView>

			{/* Why the call is unavailable, and whose setting it is.
                `me` offers the way to change it; `them` has no action to give,
                so it only explains. */}
			<ConfirmModal
				visible={showCallDisabled}
				title={tCall(
					chatRoom.callDisabledBy === "me"
						? "callsOffMineTitle"
						: "callsOffTheirsTitle",
				)}
				description={tCall(
					chatRoom.callDisabledBy === "me"
						? "callsOffMineDescription"
						: "callsOffTheirsDescription",
					{ name: chatRoom.name ?? "" },
				)}
				confirmLabel={tCall(
					chatRoom.callDisabledBy === "me"
						? "openSettingsMine"
						: "translation:common.close",
				)}
				hideCancel={chatRoom.callDisabledBy !== "me"}
				cancelLabel={t("common:cancel")}
				onConfirm={() => {
					setShowCallDisabled(false);
					if (chatRoom.callDisabledBy === "me") router.push("/profile");
				}}
				onCancel={() => setShowCallDisabled(false)}
			/>

			{/* Microphone refused — the call never starts */}
			<ConfirmModal
				visible={showMicrophoneDenied}
				title={tCall("microphoneDenied")}
				description={tCall("microphoneDeniedDescription")}
				confirmLabel={tCall("openSettings")}
				cancelLabel={t("common:cancel")}
				onConfirm={() => {
					setShowMicrophoneDenied(false);
					Linking.openSettings();
				}}
				onCancel={() => setShowMicrophoneDenied(false)}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1 },
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 8,
		paddingBottom: 10,
		borderBottomWidth: 1 },
	headerButton: {
		width: 40,
		height: 40 },
	avatar: {
		width: 38,
		height: 38,
		borderRadius: 19 },
	headerInfo: {
		flex: 1,
		gap: 1 },
	headerName: {
		fontSize: 15 },
	headerSub: {
		fontSize: 12 } });
