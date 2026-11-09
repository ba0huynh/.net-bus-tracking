import { router, useLocalSearchParams } from "expo-router";
import {
	Bell,
	BellOff,
	Briefcase,
	Building2,
	CalendarClock,
	ChevronLeft,
	Clock,
	Info,
	LifeBuoy,
	type LucideIcon,
	Megaphone,
	UserRound,
	Users,
} from "lucide-react-native";
import { useEffect } from "react";
import { Pressable, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import LoadingScreen from "@/components/screens/Loading";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { removeNotificationFromList } from "@/features/notification/notification.keys";
import { useNotification } from "@/features/notification/notification.query";
import type { NotificationType } from "@/features/notification/notification.type";
import {
	notificationBody,
	notificationHeadline,
	notificationHref,
	notificationProfileHref,
} from "@/features/notification/notification-screen";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useResponsive from "@/hooks/responsive.hook";
import useTranslate from "@/hooks/translate.hook";
import { formatDate, toDate } from "@/services/date.service";

/** What the notification is about, read off where it leads. */
type Kind =
	| "job"
	| "shift"
	| "workers"
	| "support"
	| "organization"
	| "global"
	| "other";

function kindOf(notification: NotificationType, href: string | null): Kind {
	if (href?.startsWith("/job/")) return "job";
	if (href?.startsWith("/employer/jobs/")) return "workers";
	if (href?.startsWith("/shifts/") || href?.startsWith("/employer/shifts/"))
		return "shift";
	if (href?.startsWith("/support/")) return "support";
	if (href?.startsWith("/organizations")) return "organization";
	if (notification.isGlobal) return "global";
	return "other";
}

const KIND_ICON: Record<Kind, LucideIcon> = {
	job: Briefcase,
	shift: CalendarClock,
	workers: Users,
	support: LifeBuoy,
	organization: Building2,
	global: Megaphone,
	other: Bell,
};

/** The button's label: where it goes, not just "open". */
const KIND_ACTION: Record<Kind, string> = {
	job: "openJob",
	shift: "openShift",
	workers: "openWorkers",
	support: "openSupport",
	organization: "openOrganization",
	global: "openTarget",
	other: "openTarget",
};

export default function NotificationDetailView() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const { t } = useTranslate("view:notifications.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const { isDesktop } = useResponsive();
	const insets = useSafeAreaInsets();

	const handleBack = () => {
		if (router.canGoBack()) {
			router.back();
		} else {
			router.replace("/notifications");
		}
	};

	// Usually already in hand — this screen is reached from the list. The
	// fetch is for the cold case: a deep link, or a push opening one that was
	// never listed.
	const { data: notification } = useNotification(id);
	// `null` is the server's 404, which covers "no such id" and "not yours"
	// alike — so it leaves the list rather than lingering as a row that
	// cannot open.
	const isMissing = notification === null;

	useEffect(() => {
		if (isMissing) removeNotificationFromList(id);
	}, [isMissing, id]);

	if (isMissing) return <NotificationGone onBack={handleBack} />;
	if (!notification) return <LoadingScreen />;

	const href = notificationHref(notification);
	const profileHref = notificationProfileHref(notification);
	const kind = kindOf(notification, href);
	const KindIcon = KIND_ICON[kind];
	const body = notificationBody(notification);

	return (
		<View style={styles.container}>
			<View
				surface="transparent"
				style={[
					styles.topBar,
					{ paddingTop: isDesktop ? 16 : insets.top + (isIOS ? 4 : 8) },
				]}
			>
				<Pressable
					onPress={handleBack}
					accessibilityRole="button"
					accessibilityLabel={t("common.back", { defaultValue: "Quay lại" })}
					style={styles.backBtn}
					hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
				>
					<ChevronLeft size={24} color={colors.primary} />
				</Pressable>
			</View>

			<ScrollView
				contentContainerStyle={[
					styles.content,
					{ paddingTop: 8 },
				]}
			>
				{/* What it is about, at a glance */}
				<View
					surface="transparent"
					style={[styles.iconCircle, { backgroundColor: colors.primaryMuted }]}
				>
					<KindIcon size={28} color={colors.primary} />
				</View>

				{notification.isGlobal && (
					<View
						surface="transparent"
						style={[styles.tag, { backgroundColor: colors.primary + "1A" }]}
					>
						<Megaphone size={12} color={colors.primary} />
						<Text style={[styles.tagText, { color: colors.primary }]}>
							{t("globalTag")}
						</Text>
					</View>
				)}

				<Text style={[styles.headline, { color: colors.text }]}>
					{notificationHeadline(notification)}
				</Text>

				<View surface="transparent" style={styles.timeRow}>
					<Clock size={13} color={colors.textMuted} />
					<Text variant="muted" style={styles.time}>
						{formatDate({
							date: toDate(notification.createdAt),
							template: "datetime",
						})}
					</Text>
				</View>

				{/* Rendered as-is: the body carries newlines that are part of
                    the message, not formatting to collapse. */}
				{!!body && (
					<View
						surface="surface"
						style={[styles.card, { borderColor: colors.border }]}
					>
						<Text style={[styles.message, { color: colors.text }]}>{body}</Text>
					</View>
				)}

				{/* Rows written before `data` existed never recorded what they
                    were about, and it cannot be recovered. */}
				{!href && (
					<View
						surface="transparent"
						style={[styles.note, { backgroundColor: colors.border + "55" }]}
					>
						<Info size={15} color={colors.textMuted} style={styles.noteIcon} />
						<Text variant="muted" style={styles.noteText}>
							{t("detailNote")}
						</Text>
					</View>
				)}
			</ScrollView>

			{/* Kept in reach at the bottom rather than wherever the text ends */}
			{href && (
				<View
					surface="background"
					style={[
						styles.footer,
						{
							borderTopColor: colors.border,
							paddingBottom: insets.bottom + 12,
						},
					]}
				>
					{!!profileHref && (
						<Button
							onPress={() => router.push(profileHref as never)}
							variant="outline"
							size="lg"
							icon={<UserRound size={18} color={colors.primary} />}
							label={t("viewProfile")}
							style={[styles.action, { marginBottom: 10 }]}
						/>
					)}
					<Button
						onPress={() => router.push(href as never)}
						size="lg"
						icon={<KindIcon size={18} color={colors.background} />}
						label={t(KIND_ACTION[kind])}
						style={styles.action}
					/>
				</View>
			)}
		</View>
	);
}

function NotificationGone({ onBack }: { onBack: () => void }) {
	const { t } = useTranslate("view:notifications.");
	const { colors } = useTheme();
	const { isDesktop } = useResponsive();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	return (
		<View style={styles.container}>
			<View
				surface="transparent"
				style={[
					styles.topBar,
					{ paddingTop: isDesktop ? 16 : insets.top + (isIOS ? 4 : 8) },
				]}
			>
				<Pressable
					onPress={onBack}
					accessibilityRole="button"
					accessibilityLabel={t("common.back", { defaultValue: "Quay lại" })}
					style={styles.backBtn}
					hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
				>
					<ChevronLeft size={24} color={colors.primary} />
				</Pressable>
			</View>
			<View style={styles.centered}>
			<View
				surface="transparent"
				style={[styles.iconCircle, { backgroundColor: colors.border + "55" }]}
			>
				<BellOff size={28} color={colors.textMuted} />
			</View>
			<Text variant="subheading">{t("goneTitle")}</Text>
			<Text variant="muted" style={styles.centeredHint}>
				{t("goneDescription")}
			</Text>
			<Button
				onPress={onBack}
				variant="outline"
				size="sm"
				label={t("translation:common.back")}
			/>
		</View>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	topBar: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 12,
		paddingBottom: 4,
	},
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
	},
	content: { paddingHorizontal: 20, paddingBottom: 24, gap: 12 },
	iconCircle: {
		width: 60,
		height: 60,
		borderRadius: 30,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 4,
	},
	tag: {
		flexDirection: "row",
		alignItems: "center",
		alignSelf: "flex-start",
		gap: 5,
		paddingHorizontal: 10,
		paddingVertical: 4,
		borderRadius: 999,
	},
	tagText: { fontSize: 12, fontWeight: "700" },
	headline: { fontSize: 21, fontWeight: "800", lineHeight: 28 },
	timeRow: { flexDirection: "row", alignItems: "center", gap: 6 },
	time: { fontSize: 13 },
	card: {
		marginTop: 8,
		borderRadius: 16,
		borderWidth: StyleSheet.hairlineWidth,
		padding: 16,
	},
	message: { fontSize: 15, lineHeight: 23 },
	note: {
		marginTop: 8,
		flexDirection: "row",
		gap: 10,
		padding: 12,
		borderRadius: 12,
	},
	noteIcon: { marginTop: 1 },
	noteText: { flex: 1, fontSize: 13, lineHeight: 19 },
	footer: {
		paddingHorizontal: 20,
		paddingTop: 12,
		borderTopWidth: StyleSheet.hairlineWidth,
	},
	action: { width: "100%" },

	centered: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 10,
		padding: 32,
	},
	centeredHint: { textAlign: "center" },
});
