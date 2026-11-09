import { router, useLocalSearchParams } from "expo-router";
import { ChevronLeft, Clock, MessageCircle, MessageCircleReply } from "lucide-react-native";
import { useState } from "react";
import {
	ActivityIndicator,
	RefreshControl,
	ScrollView,
	StyleSheet, 
	Pressable,
	useWindowDimensions } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import useConfirm from "@/components/modals/use-confirm";
import EmptyState from "@/components/screens/Empty";
import LoginPromptScreen from "@/components/screens/LoginPrompt";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { isSupportTicketActive } from "@/features/support/support.api";
import {
	useCloseSupportTicket,
	useSupportTicket } from "@/features/support/support.query";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import { formatDate } from "@/services/date.service";
import SupportStatusBadge from "./components/support-status-badge";

/** One ticket: what the user sent, the team's reply, and a way to close it. */
export default function SupportDetailView() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const { t, currentLanguage } = useTranslate("view:support.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const {
		state: { auth } } = useAuth();

	const { data: ticket, isError, refetch } = useSupportTicket(id);
	const { isDesktop } = useResponsive();

	const handleBack = () => {
		if (router.canGoBack()) {
			router.back();
		} else {
			router.replace("/support");
		}
	};

	const close = useCloseSupportTicket();
	const [isRefreshing, setIsRefreshing] = useState(false);
	const { confirm, confirmElement } = useConfirm();

	// `null` is the server's 404. A ticket already in hand stays on screen when
	// a later read fails, so "failed" is only for having nothing to show.
	const state: "loading" | "ready" | "missing" | "failed" = ticket
		? "ready"
		: ticket === null
			? "missing"
			: isError
				? "failed"
				: "loading";

	if (!auth) return <LoginPromptScreen />;

	const date = (value: string) =>
		formatDate({ date: value, locale: currentLanguage, template: "datetime" });

	const confirmClose = () => {
		if (!ticket) return;
		confirm({
			title: t("closeTitle"),
			description: t("closeMessage"),
			cancelLabel: t("cancel"),
			confirmLabel: t("closeConfirm"),
			variant: "destructive",
			// No error handling here: the API layer already toasts the server's
			// message.
			onConfirm: () => close.mutate(ticket.id) });
	};

	const paddingTop = 16 + (isIOS ? 0 : insets.top);

	if (state !== "ready" || !ticket) {
		return (
			<View style={[styles.flex, { paddingTop: isDesktop ? 16 : paddingTop }]}>
				{isDesktop && (
					<View surface="transparent" style={styles.desktopHeader}>
						<Pressable
							onPress={handleBack}
							accessibilityRole="button"
							accessibilityLabel={t("common.back", {
								defaultValue: "Quay lại" })}
							style={styles.backBtn}
						>
							<ChevronLeft size={24} color={colors.primary} />
						</Pressable>
						<Text style={[styles.desktopHeaderTitle, { color: colors.text }]}>
							{t("detailTitle", { defaultValue: "Chi tiết yêu cầu" })}
						</Text>
						<View style={{ width: 40 }} />
					</View>
				)}
				<View style={[styles.flex, styles.center]}>
					{state === "loading" ? (
						<ActivityIndicator color={colors.primary} />
					) : (
						<EmptyState
							icon={
								state === "missing"
									? "document-outline"
									: "cloud-offline-outline"
							}
							title={state === "missing" ? t("notFound") : t("loadFailed")}
							actionLabel={state === "failed" ? t("retry") : undefined}
							onAction={state === "failed" ? () => refetch() : undefined}
						/>
					)}
				</View>
			</View>
		);
	}

	const cardStyle = [
		styles.card,
		{ backgroundColor: colors.surface, borderColor: colors.border },
	];

	return (
		<ScrollView
			style={styles.flex}
			contentContainerStyle={[
				styles.content,
				{ paddingTop: isDesktop ? 16 : paddingTop, paddingBottom: insets.bottom + 32 },
			]}
			refreshControl={
				<RefreshControl
					refreshing={isRefreshing}
					onRefresh={async () => {
						setIsRefreshing(true);
						await refetch();
						setIsRefreshing(false);
					}}
					tintColor={colors.primary}
					colors={[colors.primary]}
				/>
			}
		>
			{isDesktop && (
				<View surface="transparent" style={styles.desktopHeader}>
					<Pressable
						onPress={handleBack}
						accessibilityRole="button"
						accessibilityLabel={t("common.back", { defaultValue: "Quay lại" })}
						style={styles.backBtn}
					>
						<ChevronLeft size={24} color={colors.primary} />
					</Pressable>
					<Text style={[styles.desktopHeaderTitle, { color: colors.text }]}>
						{t("detailTitle", { defaultValue: "Chi tiết yêu cầu" })}
					</Text>
					<View style={{ width: 40 }} />
				</View>
			)}
			<View surface="transparent" style={styles.desktopWrap}>
			<View surface="transparent" style={styles.topRow}>
				<SupportStatusBadge status={ticket.status} />
				<Text variant="muted" style={styles.small}>
					{t(`category.${ticket.category}`)}
				</Text>
			</View>
			<Text variant="heading" style={styles.subject}>
				{ticket.subject}
			</Text>
			<Text variant="muted" style={styles.small}>
				{t("sentAt", { date: date(ticket.createdAt) })}
			</Text>

			<View surface="transparent" style={cardStyle}>
				<Text variant="muted" style={styles.cardLabel}>
					{t("yourMessage")}
				</Text>
				<Text style={styles.body} selectable>
					{ticket.message}
				</Text>
			</View>

			{ticket.adminReply ? (
				<View
					surface="transparent"
					style={[
						styles.card,
						{
							backgroundColor: colors.success + "14",
							borderColor: colors.success + "55" },
					]}
				>
					<View surface="transparent" style={styles.replyHeader}>
						<MessageCircleReply size={16} color={colors.success} />
						<Text style={[styles.cardLabel, { color: colors.success }]}>
							{t("reply")}
						</Text>
						{!!ticket.repliedAt && (
							<Text variant="muted" style={[styles.small, styles.replyDate]}>
								{date(ticket.repliedAt)}
							</Text>
						)}
					</View>
					<Text style={styles.body} selectable>
						{ticket.adminReply}
					</Text>
				</View>
			) : (
				isSupportTicketActive(ticket.status) && (
					<View surface="transparent" style={[cardStyle, styles.waiting]}>
						<Clock size={18} color={colors.textMuted} />
						<Text variant="muted" style={styles.waitingText}>
							{t("waiting")}
						</Text>
					</View>
				)
			)}

			{!!ticket.chatId && (
				<Button
					label={t("openChat")}
					icon={<MessageCircle size={18} color="#fff" />}
					onPress={() => router.push(`/chat/${ticket.chatId}`)}
					style={styles.closeButton}
				/>
			)}

			{ticket.status !== "closed" && (
				<Button
					variant="outline"
					label={t("close")}
					loading={close.isPending}
					onPress={confirmClose}
					style={styles.closeButton}
				/>
			)}
			{confirmElement}
			</View>
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	flex: { flex: 1 },
	center: { justifyContent: "center", alignItems: "center" },
	content: { paddingHorizontal: 20, gap: 10 },
	desktopHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		maxWidth: 760,
		width: "100%",
		alignSelf: "center",
		marginBottom: 12 },
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center" },
	desktopHeaderTitle: {
		fontSize: 18,
		fontWeight: "700" },
	desktopWrap: {
		width: "100%",
		maxWidth: 760,
		alignSelf: "center",
		gap: 10 },
	topRow: { flexDirection: "row", alignItems: "center", gap: 8 },
	subject: { fontSize: 22, fontWeight: "700", marginTop: 4 },
	small: { fontSize: 12 },
	card: {
		borderRadius: 14,
		borderWidth: StyleSheet.hairlineWidth,
		padding: 14,
		gap: 8,
		marginTop: 8 },
	cardLabel: {
		fontSize: 12,
		fontWeight: "600",
		textTransform: "uppercase",
		letterSpacing: 0.5 },
	body: { fontSize: 15, lineHeight: 22 },
	replyHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
	replyDate: { marginLeft: "auto" },
	waiting: { flexDirection: "row", alignItems: "center", gap: 10 },
	waitingText: { flex: 1, fontSize: 14, lineHeight: 20 },
	closeButton: { marginTop: 16 } });
