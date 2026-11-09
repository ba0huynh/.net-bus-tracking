import { ArrowLeft } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Pressable,
	ScrollView,
	StyleSheet,
	Switch,
	useWindowDimensions,
} from "react-native";
import Toast from "react-native-toast-message";
import ChatApi from "@/api/chat.api";
import Image from "@/components/ui/image";
import { useSavedSwitch } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import type { ChatSenderMemberType } from "../stores/chat.type";

/**
 * The members of a group, with a switch each for who may send when only
 * selected people can: the owner always can, an admin is someone the owner
 * switched on. Each switch is saved at once, like the send rule above it.
 *
 * Shown in place of the settings (not as a second modal on top of them, which
 * iOS does not stack reliably).
 */
export default function ChatSenderPicker({
	chatId,
	onBack,
}: {
	chatId: string;
	onBack: () => void;
}) {
	const { auth } = useAuth().state;
	const { colors } = useTheme();
	const { t } = useTranslation();
	const { height } = useWindowDimensions();
	const [members, setMembers] = useState<ChatSenderMemberType[] | null>(null);
	const [failed, setFailed] = useState(false);
	/** Members whose switch is being saved, so one is not hit twice. */

	const load = useCallback(async () => {
		if (!auth) return;
		setFailed(false);
		try {
			setMembers(
				await ChatApi.getChatMembers({ token: auth.session.token, chatId }),
			);
		} catch {
			setFailed(true);
		}
	}, [auth, chatId]);

	useEffect(() => {
		void load();
	}, [load]);

	/**
	 * Saves one member's role and, once it took, writes it into the list — the
	 * switch itself already shows it (see MemberRoleSwitch). Answers whether it
	 * was saved.
	 */
	const saveRole = async (member: ChatSenderMemberType, isAdmin: boolean) => {
		if (!auth) return false;
		const role = isAdmin ? "admin" : "member";
		await ChatApi.setMemberRole({
			token: auth.session.token,
			chatId,
			userId: member.id,
			role,
		});
		setMembers(
			(list) =>
				list?.map((m) => (m.id === member.id ? { ...m, role } : m)) ?? list,
		);
		return true;
	};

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
					{t("screens.chat.sendersTitle")}
				</Text>
			</View>
			<Text variant="muted" style={styles.hint}>
				{t("screens.chat.sendersHint")}
			</Text>

			{members === null && !failed && (
				<ActivityIndicator style={styles.loading} color={colors.primary} />
			)}
			{failed && (
				<Pressable onPress={load} style={styles.loading}>
					<Text variant="muted">{t("screens.chat.membersLoadFailed")}</Text>
				</Pressable>
			)}

			{members && (
				<ScrollView style={{ maxHeight: height * 0.7 }}>
					{members.map((member) => {
						const isOwner = member.role === "owner";
						return (
							<View surface="transparent" key={member.id} style={styles.row}>
								<Image source={member.image} style={styles.avatar} />
								<View surface="transparent" style={styles.rowText}>
									<Text numberOfLines={1} style={styles.name}>
										{member.name}
										{member.isMe ? ` (${t("screens.chat.you")})` : ""}
									</Text>
									{isOwner && (
										<Text variant="muted" style={styles.badge}>
											{t("screens.chat.ownerBadge")}
										</Text>
									)}
								</View>
								{/* The owner can always send, so there is nothing to switch. */}
								{!isOwner && (
									<MemberRoleSwitch
										isAdmin={member.role === "admin"}
										save={(isAdmin) => saveRole(member, isAdmin)}
										onError={() =>
											Toast.show({
												type: "error",
												text1: t("screens.chat.roleUpdateFailed"),
											})
										}
									/>
								)}
							</View>
						);
					})}
				</ScrollView>
			)}
		</View>
	);
}

/**
 * One member's "may send" switch. Its own component so each row can hold its
 * own value: it moves with the tap, is never disabled while saving and goes
 * back if the save fails — see useSavedSwitch. Disabling it during the save
 * was what made it stutter on iOS.
 */
function MemberRoleSwitch({
	isAdmin,
	save,
	onError,
}: {
	isAdmin: boolean;
	save: (isAdmin: boolean) => Promise<boolean>;
	onError: () => void;
}) {
	const [value, onChange] = useSavedSwitch(isAdmin, save, onError);
	return <Switch value={value} onValueChange={onChange} />;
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
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 10,
	},
	avatar: { width: 40, height: 40, borderRadius: 20 },
	rowText: { flex: 1, gap: 2 },
	name: { fontSize: 15 },
	badge: { fontSize: 12 },
});
