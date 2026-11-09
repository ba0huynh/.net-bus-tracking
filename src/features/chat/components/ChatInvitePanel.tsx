import * as Clipboard from "expo-clipboard";
import { ArrowLeft, Copy, RefreshCw, Share2 } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, Share, StyleSheet } from "react-native";
import Toast from "react-native-toast-message";
import ChatApi from "@/api/chat.api";
import { chatInviteLink } from "@/common/functions/share-link";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import { formatDate } from "@/services/date.service";
import type { ChatInviteLinkType } from "../stores/chat.type";

/** How long a new link lasts; null is for ever. */
const EXPIRY_CHOICES: { days: number | null; labelKey: string }[] = [
	{ days: 1, labelKey: "oneDay" },
	{ days: 7, labelKey: "sevenDays" },
	{ days: 30, labelKey: "thirtyDays" },
	{ days: null, labelKey: "never" },
];

/**
 * The invite link of a group, for its owner and admins: make one, share or copy
 * it, switch it off and make a new one. Anyone signed in who opens the link can
 * join, and is recorded as invited by whoever made it.
 *
 * Shown in place of the settings, as the sender picker is.
 */
export default function ChatInvitePanel({
	chatId,
	chatName,
	onBack,
}: {
	chatId: string;
	chatName: string | null;
	onBack: () => void;
}) {
	const { auth } = useAuth().state;
	const { colors } = useTheme();
	const { t } = useTranslation();
	const [link, setLink] = useState<ChatInviteLinkType | null | undefined>(
		undefined,
	);
	const [failed, setFailed] = useState(false);
	const [busy, setBusy] = useState(false);
	const [expiryDays, setExpiryDays] = useState<number | null>(7);

	const load = useCallback(async () => {
		if (!auth) return;
		setFailed(false);
		try {
			const links = await ChatApi.getInviteLinks({
				token: auth.session.token,
				chatId,
			});
			// Newest first; the older ones are still valid but one is enough to share.
			setLink(links[0] ?? null);
		} catch {
			setFailed(true);
		}
	}, [auth, chatId]);

	useEffect(() => {
		void load();
	}, [load]);

	async function make({ reset }: { reset: boolean }) {
		if (!auth || busy) return;
		setBusy(true);
		try {
			// A reset switches every link off first, so the old ones stop working.
			if (reset)
				await ChatApi.revokeInviteLinks({ token: auth.session.token, chatId });
			setLink(
				await ChatApi.createInviteLink({
					token: auth.session.token,
					chatId,
					expiresInDays: expiryDays,
				}),
			);
		} catch {
			Toast.show({ type: "error", text1: t("screens.chat.invite.failed") });
		} finally {
			setBusy(false);
		}
	}

	const url = link ? chatInviteLink(link.code) : "";

	async function copy() {
		await Clipboard.setStringAsync(url);
		Toast.show({ type: "success", text1: t("screens.chat.invite.copied") });
	}

	async function share() {
		try {
			await Share.share({
				message: t("screens.chat.invite.shareMessage", {
					name: chatName ?? "",
					url,
				}),
			});
		} catch {
			// Not every browser can share; copying is the same thing by hand.
			await copy();
		}
	}

	return (
		<View surface="transparent" style={styles.container}>
			<View surface="transparent" style={styles.titleBar}>
				<Pressable
					onPress={onBack}
					hitSlop={8}
					accessibilityLabel={t("common.back")}
					style={({ pressed }) => [
						styles.backButton,
						{ backgroundColor: colors.border },
						pressed && styles.pressed,
					]}
				>
					<ArrowLeft size={16} color={colors.textMuted} />
				</Pressable>
				<Text variant="subheading" style={styles.titleText}>
					{t("screens.chat.invite.title")}
				</Text>
			</View>
			<Text variant="muted" style={styles.hint}>
				{t("screens.chat.invite.hint")}
			</Text>

			{link === undefined && !failed && (
				<ActivityIndicator style={styles.loading} color={colors.primary} />
			)}
			{failed && (
				<Pressable onPress={load} style={styles.loading}>
					<Text variant="muted">{t("screens.chat.invite.loadFailed")}</Text>
				</Pressable>
			)}

			{link === null && (
				<View surface="transparent" style={styles.block}>
					<Text variant="label">{t("screens.chat.invite.expiresIn")}</Text>
					<View surface="transparent" style={styles.chips}>
						{EXPIRY_CHOICES.map((choice) => {
							const selected = choice.days === expiryDays;
							return (
								<Pressable
									key={choice.labelKey}
									onPress={() => setExpiryDays(choice.days)}
									accessibilityRole="radio"
									accessibilityState={{ selected }}
									style={[
										styles.chip,
										{
											borderColor: selected ? colors.primary : colors.border,
											backgroundColor: selected
												? colors.primaryMuted
												: "transparent",
										},
									]}
								>
									<Text
										style={{
											color: selected ? colors.primary : colors.text,
											fontSize: 13,
										}}
									>
										{t(`screens.chat.invite.${choice.labelKey}`)}
									</Text>
								</Pressable>
							);
						})}
					</View>
					<Button
						label={t("screens.chat.invite.create")}
						onPress={() => make({ reset: false })}
						loading={busy}
					/>
				</View>
			)}

			{link && (
				<View surface="transparent" style={styles.block}>
					<View
						surface="transparent"
						style={[
							styles.linkBox,
							{ borderColor: colors.border, backgroundColor: colors.surface },
						]}
					>
						<Text selectable numberOfLines={2} style={styles.linkText}>
							{url}
						</Text>
					</View>
					<Text variant="muted" style={styles.meta}>
						{link.expiresAt
							? t("screens.chat.invite.expiresOn", {
									date: formatDate({ date: link.expiresAt, template: "date" }),
								})
							: t("screens.chat.invite.noExpiry")}
						{" · "}
						{t("screens.chat.invite.joined", { count: link.useCount })}
					</Text>
					<View surface="transparent" style={styles.actions}>
						<Button
							label={t("screens.chat.invite.share")}
							icon={<Share2 size={16} color="#fff" />}
							onPress={share}
							style={styles.action}
						/>
						<Button
							variant="outline"
							label={t("screens.chat.invite.copy")}
							icon={<Copy size={16} color={colors.primary} />}
							textStyle={{ color: colors.primary }}
							onPress={copy}
							style={[styles.action, { borderColor: colors.primary }]}
						/>
					</View>
					<Button
						variant="outline"
						label={t("screens.chat.invite.reset")}
						icon={<RefreshCw size={16} color={colors.danger} />}
						textStyle={{ color: colors.danger }}
						onPress={() => make({ reset: true })}
						loading={busy}
						style={{ borderColor: colors.danger }}
					/>
					<Text variant="muted" style={styles.meta}>
						{t("screens.chat.invite.resetHint")}
					</Text>
				</View>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	container: { gap: 4 },
	titleBar: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 10,
	},
	backButton: {
		width: 26,
		height: 26,
		borderRadius: 13,
		alignItems: "center",
		justifyContent: "center",
	},
	pressed: { opacity: 0.6 },
	titleText: { fontSize: 16, fontWeight: "600" },
	hint: { fontSize: 12, paddingBottom: 8 },
	loading: { paddingVertical: 24, alignItems: "center" },
	block: { gap: 12 },
	chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
	chip: {
		borderWidth: 1,
		borderRadius: 999,
		paddingHorizontal: 12,
		paddingVertical: 6,
	},
	linkBox: {
		borderWidth: 1,
		borderRadius: 10,
		paddingHorizontal: 12,
		paddingVertical: 10,
	},
	linkText: { fontSize: 14 },
	meta: { fontSize: 12 },
	actions: { flexDirection: "row", gap: 8 },
	action: { flex: 1 },
});
