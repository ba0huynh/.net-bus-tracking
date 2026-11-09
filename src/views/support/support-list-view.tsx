import { router } from "expo-router";
import { ChevronLeft, ChevronRight, MessageCircleReply, Plus } from "lucide-react-native";
import { useCallback, useState } from "react";
import {
	ActivityIndicator,
	FlatList,
	RefreshControl,
	StyleSheet,
	TouchableOpacity, 
	Pressable,
	useWindowDimensions } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import EmptyState from "@/components/screens/Empty";
import LoginPromptScreen from "@/components/screens/LoginPrompt";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import useRefetchOnFocus from "@/features/query/refetch-on-focus.hook";
import { useSupportTickets } from "@/features/support/support.query";
import useViewMode from "@/features/view-mode/view-mode.hook";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import { formatDate } from "@/services/date.service";
import SupportStatusBadge from "./components/support-status-badge";

/** The user's support tickets, newest first, with a button to open a new one. */
export default function SupportListView() {
	const { t, currentLanguage } = useTranslate("view:support.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const {
		state: { auth } } = useAuth();

	const { isDesktop } = useResponsive();
	const { isEmployer } = useViewMode();

	const handleBack = () => {
		if (router.canGoBack()) {
			router.back();
		} else {
			router.replace(isEmployer ? "/employer/profile" : "/profile");
		}
	};

	const { data: tickets, isError: hasFailed, refetch } = useSupportTickets();
	const [isRefreshing, setIsRefreshing] = useState(false);

	// On every return, not only on mount: coming back from the form or a ticket
	// should show the new ticket and any status change. Only when signed in —
	// `refetch` asks even while the query is switched off.
	useRefetchOnFocus(
		useCallback(
			(options?: { cancelRefetch?: boolean }) => {
				if (auth) refetch(options);
			},
			[auth, refetch],
		),
	);

	const handleRefresh = async () => {
		setIsRefreshing(true);
		await refetch();
		setIsRefreshing(false);
	};

	if (!auth) return <LoginPromptScreen />;

	const header = (
		<View
			surface="transparent"
			style={[
				styles.header,
				{ paddingTop: isDesktop ? 20 : 16 + (isIOS ? 0 : insets.top) },
			]}
		>
			{isDesktop && (
				<Pressable
					onPress={handleBack}
					accessibilityRole="button"
					accessibilityLabel={t("common.back", { defaultValue: "Quay lại" })}
					style={styles.backBtn}
				>
					<ChevronLeft size={24} color={colors.primary} />
				</Pressable>
			)}
			<View surface="transparent" style={styles.headerText}>
				<Text variant="subheading" style={styles.title}>
					{t("title")}
				</Text>
				<Text variant="muted" style={styles.subtitle}>
					{t("subtitle")}
				</Text>
			</View>
			<Button
				size="sm"
				label={t("new")}
				icon={<Plus size={16} color="#fff" />}
				onPress={() => router.push("/support/new")}
			/>
		</View>
	);

	if (!tickets) {
		return (
			<View style={styles.container}>
				<View surface="transparent" style={styles.desktopWrap}>
					{header}
					{hasFailed ? (
						<EmptyState
							icon="cloud-offline-outline"
							title={t("loadFailed")}
							actionLabel={t("retry")}
							onAction={() => refetch()}
						/>
					) : (
						<View surface="transparent" style={styles.center}>
							<ActivityIndicator color={colors.primary} />
						</View>
					)}
				</View>
			</View>
		);
	}

	return (
		<View style={styles.container}>
			<View surface="transparent" style={styles.desktopWrap}>
				{header}
			<FlatList
				data={tickets}
				keyExtractor={(item) => item.id}
				contentContainerStyle={[
					styles.list,
					{ paddingBottom: insets.bottom + 16 },
					tickets.length === 0 && styles.center,
				]}
				refreshControl={
					<RefreshControl
						refreshing={isRefreshing}
						onRefresh={handleRefresh}
						tintColor={colors.primary}
						colors={[colors.primary]}
					/>
				}
				ListEmptyComponent={
					<EmptyState
						icon="help-buoy-outline"
						title={t("emptyTitle")}
						description={t("emptyDescription")}
						actionLabel={t("new")}
						onAction={() => router.push("/support/new")}
					/>
				}
				renderItem={({ item }) => (
					<TouchableOpacity
						activeOpacity={0.7}
						onPress={() => router.push(`/support/${item.id}`)}
						style={[
							styles.card,
							{ backgroundColor: colors.surface, borderColor: colors.border },
						]}
					>
						<View surface="transparent" style={styles.cardBody}>
							<View surface="transparent" style={styles.cardTop}>
								<SupportStatusBadge status={item.status} />
								<Text variant="muted" style={styles.category}>
									{t(`category.${item.category}`)}
								</Text>
							</View>
							<Text style={styles.subject} numberOfLines={2}>
								{item.subject}
							</Text>
							<View surface="transparent" style={styles.cardMeta}>
								<Text variant="muted" style={styles.date}>
									{formatDate({
										date: item.createdAt,
										locale: currentLanguage,
										template: "datetime" })}
								</Text>
								{!!item.adminReply && (
									<View surface="transparent" style={styles.replied}>
										<MessageCircleReply size={13} color={colors.success} />
										<Text
											style={[styles.repliedText, { color: colors.success }]}
										>
											{t("replied")}
										</Text>
									</View>
								)}
							</View>
						</View>
						<ChevronRight size={18} color={colors.textMuted} />
					</TouchableOpacity>
				)}
			/>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	center: { flexGrow: 1, justifyContent: "center", alignItems: "center" },
	desktopWrap: {
		flex: 1,
		width: "100%",
		maxWidth: 760,
		alignSelf: "center" },
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center" },
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingHorizontal: 16,
		paddingBottom: 12 },
	headerText: { flex: 1 },
	title: { fontSize: 22, fontWeight: "700" },
	subtitle: { fontSize: 13, marginTop: 2 },
	list: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },
	card: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		borderRadius: 14,
		borderWidth: StyleSheet.hairlineWidth,
		padding: 14 },
	cardBody: { flex: 1, gap: 6 },
	cardTop: { flexDirection: "row", alignItems: "center", gap: 8 },
	category: { fontSize: 12 },
	subject: { fontSize: 15, fontWeight: "600" },
	cardMeta: { flexDirection: "row", alignItems: "center", gap: 10 },
	date: { fontSize: 12 },
	replied: { flexDirection: "row", alignItems: "center", gap: 4 },
	repliedText: { fontSize: 12, fontWeight: "600" } });
