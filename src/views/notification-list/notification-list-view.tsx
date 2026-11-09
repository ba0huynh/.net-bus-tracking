import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { AlertCircle, CheckCheck, ChevronRight } from "lucide-react-native";
import {
	Platform,
	RefreshControl,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MascotLoading from "@/components/mascot/mascot-loading";
import EmptyState from "@/components/screens/Empty";
import LoginPromptScreen from "@/components/screens/LoginPrompt";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import AdBanner from "@/features/ads/components/ad-banner";
import { useAuth } from "@/features/auth/hooks/auth.context";
import type { NotificationType } from "@/features/notification/notification.type";
import {
	notificationBody,
	notificationHeadline,
	notificationHref,
	notificationProfileHref,
} from "@/features/notification/notification-screen";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import { formatDate, toDate } from "@/services/date.service";
import useNotificationListView from "./notification-list-view.hook";
export default function NotificationListView() {
	const { t } = useTranslate("view:notifications.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const {
		state: { auth },
	} = useAuth();
	const {
		notifications,
		unreadCount,
		isLoading,
		hasFailed,
		isRefreshing,
		handleRefresh,
		open,
		markAllRead,
		isMarkingAllRead,
		hasUnread,
	} = useNotificationListView();

	if (!auth) return <LoginPromptScreen />;

	const contentPadding = {
		paddingTop: 8,
		paddingBottom: insets.bottom + 16,
	};

	const refreshControl = (
		<RefreshControl
			refreshing={isRefreshing}
			onRefresh={handleRefresh}
			tintColor={colors.primary}
			colors={[colors.primary]}
		/>
	);

	return (
		<View style={styles.container}>
			{/* iOS gets the stack header from the root layout. */}
			<View
				surface="transparent"
				style={[styles.header, { paddingTop: 16 + (isIOS ? 0 : insets.top) }]}
			>
				<View surface="transparent" style={styles.headerText}>
					<Text variant="subheading" style={styles.title}>
						{t("title")}
					</Text>
					{unreadCount > 0 && (
						<Text variant="muted" style={styles.subtitle}>
							{t("unread", { count: unreadCount })}
						</Text>
					)}
				</View>
				{hasUnread && (
					<Button
						onPress={markAllRead}
						loading={isMarkingAllRead}
						variant="outline"
						size="sm"
						icon={<CheckCheck size={15} color={colors.primary} />}
						label={t("markAllRead")}
						style={{ borderColor: colors.primary + "55" }}
					/>
				)}
			</View>

			{isLoading ? (
				<View surface="transparent" style={styles.center}>
					<MascotLoading />
				</View>
			) : hasFailed ? (
				<View style={styles.center}>
					<AlertCircle size={32} color={colors.textMuted} />
					<Text variant="muted" style={styles.errorText}>
						{t("loadFailed")}
					</Text>
					<Button
						onPress={handleRefresh}
						variant="outline"
						size="sm"
						label={t("retry")}
					/>
				</View>
			) : notifications.length === 0 ? (
				// A ScrollView so the pull gesture still has something to grab
				// when there is nothing in the list.
				<ScrollView
					contentContainerStyle={[styles.emptyContent, contentPadding]}
					alwaysBounceVertical
					refreshControl={refreshControl}
				>
					<EmptyState
						icon="notifications-outline"
						title={t("emptyTitle")}
						description={t("emptyDescription")}
					/>
				</ScrollView>
			) : (
				<FlashList
					data={notifications}
					keyExtractor={(item) => item.id}
					contentContainerStyle={{ ...styles.list, ...contentPadding }}
					ItemSeparatorComponent={Separator}
					alwaysBounceVertical
					refreshControl={refreshControl}
					renderItem={({ item }) => (
						<NotificationRow item={item} onPress={() => open(item)} />
					)}
					// After the last notification, never between them: every
					// row opens something, and an ad among them is a mis-tap
					// waiting to happen. Only on this branch, so an empty list
					// is not left showing nothing but an ad.
					ListFooterComponent={<AdBanner style={styles.ad} />}
				/>
			)}
		</View>
	);
}

function Separator() {
	return <View surface="transparent" style={{ height: 8 }} />;
}

function NotificationRow({
	item,
	onPress,
}: {
	item: NotificationType;
	onPress: () => void;
}) {
	const { t } = useTranslate("view:notifications.");
	const { colors } = useTheme();
	// Either field can be the populated one, so the headline is whichever is
	// there rather than always `title`.
	const headline = notificationHeadline(item);
	const body = notificationBody(item);
	// Only rows that resolve to a route we have are tappable through.
	const canOpen = !!notificationHref(item);
	const profileHref = notificationProfileHref(item);

	return (
		<TouchableOpacity
			onPress={onPress}
			activeOpacity={0.7}
			accessibilityRole="button"
			style={[
				styles.row,
				{
					borderColor: colors.border,
					backgroundColor: item.is_read ? undefined : colors.primarySubtle,
				},
			]}
		>
			{/* Unread is the only state a row has, so it gets the dot rather
                than a heavier treatment. */}
			<View
				surface="transparent"
				style={[
					styles.unreadDot,
					{ backgroundColor: item.is_read ? "transparent" : colors.primary },
				]}
			/>
			<View surface="transparent" style={styles.rowText}>
				<Text
					style={[styles.headline, !item.is_read && styles.headlineUnread]}
					numberOfLines={2}
				>
					{headline}
				</Text>
				{/* Not clamped to one line: the body carries newlines that are
                    part of the message. */}
				{!!body && (
					<Text variant="muted" style={styles.body} numberOfLines={4}>
						{body}
					</Text>
				)}
				<View surface="transparent" style={styles.metaRow}>
					<Text variant="caption">
						{formatDate({ date: toDate(item.createdAt), template: "datetime" })}
					</Text>
					{item.isGlobal && (
						<Text variant="caption" style={{ color: colors.primary }}>
							{t("globalTag")}
						</Text>
					)}
					{/* The person it is about, as well as the thing. A text
                        link, not a button: a button inside the row's own
                        would be a <button> in a <button> on web. */}
					{!!profileHref && (
						<Text
							onPress={() => router.push(profileHref as never)}
							accessibilityRole="link"
							suppressHighlighting
							style={[styles.profileLink, { color: colors.primary }]}
						>
							{t("viewProfile")}
						</Text>
					)}
				</View>
			</View>
			{/* No chevron when there is nowhere to go — every row written
                before `data` existed is permanently non-tappable. */}
			{canOpen && (
				<ChevronRight
					size={16}
					color={colors.textMuted}
					style={styles.chevron}
				/>
			)}
		</TouchableOpacity>
	);
}

const styles = StyleSheet.create({
	// Full width: cancels the list's 16px side padding.
	ad: { marginTop: 16, marginHorizontal: -16 },
	container: { flex: 1, width: "100%", maxWidth: 720, alignSelf: "center" },
	header: {
		flexDirection: "row",
		alignItems: "flex-end",
		gap: 12,
		paddingHorizontal: 16,
		paddingBottom: 12,
	},
	headerText: { flex: 1, gap: 2 },
	title: { fontSize: 18 },
	subtitle: { fontSize: 13 },

	center: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 12,
		padding: 32,
	},
	errorText: { textAlign: "center" },

	list: { paddingHorizontal: 16 },
	emptyContent: { flexGrow: 1, paddingHorizontal: 16 },

	row: {
		flexDirection: "row",
		gap: 10,
		borderWidth: StyleSheet.hairlineWidth,
		borderRadius: 12,
		paddingHorizontal: 12,
		paddingVertical: 12,
	},
	unreadDot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
	rowText: { flex: 1, gap: 4 },
	headline: { fontSize: 14, lineHeight: 19 },
	headlineUnread: { fontWeight: "700" },
	body: { fontSize: 13, lineHeight: 18 },
	metaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
	chevron: { alignSelf: "center" },
	profileLink: { fontSize: 12, fontWeight: "700" },
});
