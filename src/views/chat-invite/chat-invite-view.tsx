import { router, useLocalSearchParams } from "expo-router";
import { Link2 } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ChatApi from "@/api/chat.api";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import useAuthStore from "@/features/auth/hooks/auth.store";
import type { ChatInvitePreviewType } from "@/features/chat/stores/chat.type";
import { useChatRoomStore } from "@/features/chat/stores/chat-room.store";
import { useTheme } from "@/hooks/contexts/theme.context";

type Failure = "signIn" | "invalid" | "expired" | "full" | "failed";

/** The server's reason for turning a link down, as a screen state. */
function failureOf(error: unknown): Failure {
	const status = (error as { status?: number } | null)?.status;
	const code = (error as { code?: string } | null)?.code;
	if (code === "invite_expired" || code === "invite_revoked") return "expired";
	if (code === "invite_full") return "full";
	if (status === 404 || code === "invite_not_found") return "invalid";
	return "failed";
}

/**
 * Where a group's invite link lands — `/chat/invite/:code`.
 *
 * Reached from a universal / app link on a phone with the app, or in the web
 * build without it. Shows the group and who invited them, and joins on a tap;
 * someone already in the group is taken straight to it. Needs an account: the
 * invitation records who joined.
 */
export default function ChatInviteView() {
	const { code } = useLocalSearchParams<{ code: string }>();
	const { t } = useTranslation();
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const {
		state: { auth, isLoading: isPendingAuth },
	} = useAuth();

	const [preview, setPreview] = useState<ChatInvitePreviewType | null>(null);
	const [failure, setFailure] = useState<Failure | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [isJoining, setIsJoining] = useState(false);

	const openChat = useCallback(async (chatId: string, token: string) => {
		// The chat list holds the chats the person is in; a new one is added to it
		// so the room opens at once.
		const store = useChatRoomStore.getState();
		if (!store.chats.some((chat) => chat.id === chatId))
			await store.getByChatId(token, chatId).catch(() => null);
		router.replace(`/chat/${chatId}`);
	}, []);

	const load = useCallback(async () => {
		if (!code) return setFailure("invalid");
		if (!auth) {
			setIsLoading(false);
			return setFailure("signIn");
		}
		setIsLoading(true);
		setFailure(null);
		try {
			const found = await ChatApi.getInvitePreview({
				token: auth.session.token,
				code,
			});
			// Already in: nothing to ask, the link just opens the chat.
			if (found.alreadyMember)
				return await openChat(found.chatId, auth.session.token);
			setPreview(found);
		} catch (error) {
			setFailure(failureOf(error));
		} finally {
			setIsLoading(false);
		}
	}, [auth, code, openChat]);

	useEffect(() => {
		// Waits for the saved session, so someone signed in is not asked to sign in.
		if (isPendingAuth) return;
		void load();
	}, [isPendingAuth, load]);

	async function join() {
		if (!auth || !code || isJoining) return;
		setIsJoining(true);
		try {
			const { chatId } = await ChatApi.joinByInvite({
				token: auth.session.token,
				code,
			});
			await openChat(chatId, auth.session.token);
		} catch (error) {
			setFailure(failureOf(error));
			setPreview(null);
		} finally {
			setIsJoining(false);
		}
	}

	const goHome = () => router.replace("/");

	return (
		<View
			style={[
				styles.container,
				{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
			]}
		>
			{isLoading || isPendingAuth ? (
				<ActivityIndicator color={colors.primary} />
			) : (
				<View
					surface="transparent"
					style={[
						styles.card,
						{ backgroundColor: colors.surface, borderColor: colors.border },
					]}
				>
					{preview ? (
						<>
							<Image source={preview.image} style={styles.avatar} />
							<Text variant="subheading" style={styles.title}>
								{t("screens.chat.inviteJoin.title")}
							</Text>
							<Text style={styles.name}>
								{preview.name || t("screens.chat.inviteJoin.unnamed")}
							</Text>
							<Text variant="muted" style={styles.subtle}>
								{t("screens.chat.inviteJoin.members", {
									count: preview.memberCount,
								})}
								{preview.invitedBy
									? ` · ${t("screens.chat.inviteJoin.invitedBy", { name: preview.invitedBy.name })}`
									: ""}
							</Text>
							<Button
								label={t("screens.chat.inviteJoin.join")}
								onPress={join}
								loading={isJoining}
								style={styles.button}
							/>
							<Button
								variant="outline"
								label={t("screens.chat.inviteJoin.notNow")}
								onPress={goHome}
								style={styles.button}
							/>
						</>
					) : (
						<>
							<View
								surface="transparent"
								style={[
									styles.icon,
									{ backgroundColor: colors.primary + "1A" },
								]}
							>
								<Link2 size={26} color={colors.textMuted} />
							</View>
							<Text variant="subheading" style={styles.title}>
								{t(`screens.chat.inviteJoin.${failure ?? "invalid"}Title`)}
							</Text>
							<Text variant="muted" style={styles.subtle}>
								{t(
									`screens.chat.inviteJoin.${failure ?? "invalid"}Description`,
								)}
							</Text>
							{failure === "signIn" && (
								<Button
									label={t("screens.chat.inviteJoin.signIn")}
									onPress={() => useAuthStore.getState().handleShowAuthModal()}
									style={styles.button}
								/>
							)}
							{failure === "failed" && (
								<Button
									label={t("screens.chat.inviteJoin.retry")}
									onPress={load}
									style={styles.button}
								/>
							)}
							<Button
								variant="outline"
								label={t("screens.chat.inviteJoin.goHome")}
								onPress={goHome}
								style={styles.button}
							/>
						</>
					)}
				</View>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 16,
	},
	card: {
		width: "100%",
		maxWidth: 420,
		alignItems: "center",
		gap: 8,
		borderWidth: 1,
		borderRadius: 16,
		padding: 24,
	},
	icon: {
		width: 56,
		height: 56,
		borderRadius: 28,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 4,
	},
	avatar: { width: 72, height: 72, borderRadius: 36, marginBottom: 4 },
	title: { fontSize: 16, textAlign: "center" },
	name: { fontSize: 20, fontWeight: "700", textAlign: "center" },
	subtle: { fontSize: 13, textAlign: "center" },
	button: { alignSelf: "stretch", marginTop: 8 },
});
