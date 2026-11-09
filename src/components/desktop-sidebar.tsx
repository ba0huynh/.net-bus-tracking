import { Image } from "expo-image";
import { router, usePathname } from "expo-router";
import {
	Bell,
	BriefcaseBusiness,
	Calendar,
	ClipboardClock,
	Home,
	LogIn,
	LogOut,
	type LucideIcon,
	MessageCircleMore,
	Search,
	Smartphone,
	User,
} from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Platform,
	Pressable,
	StyleSheet,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import LanguageSelector from "@/components/LanguageSelector";
import { ConfirmModal } from "@/components/modals/Confirm";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useHasEmployerActivity } from "@/features/employer-activity/employer-activity.query";
import { useAppLinksStore } from "@/features/init/app-links.store";
import { useDownloadPromptStore } from "@/features/init/download-prompt.store";
import { useUnreadNotificationCount } from "@/features/notification/notification.query";
import useViewMode from "@/features/view-mode/view-mode.hook";
import { ViewModes } from "@/features/view-mode/view-mode.store";
import { useTheme } from "@/hooks/contexts/theme.context";
import { useJobAlertPrompt } from "@/views/job-alert/hooks/job-alert-need-configure.hook";
import type { BottomTabCTA } from "./bottom-tab";
import Text from "./ui/text";

export default function DesktopSidebar({ cta }: { cta?: BottomTabCTA }) {
	const insets = useSafeAreaInsets();
	const { t } = useTranslation();
	const { colors } = useTheme();
	const pathname = usePathname() || "";
	const {
		state: { auth },
		signOut,
	} = useAuth();
	const [confirmLogoutVisible, setConfirmLogoutVisible] = useState(false);
	const unreadCount = useUnreadNotificationCount();
	const downloadPrompt = useAppLinksStore((state) => state.downloadPrompt);
	const { isEmployer, selectMode } = useViewMode();
	const [isSwitchingMode, setIsSwitchingMode] = useState(false);
	const hasPendingWorkersAlert = useHasEmployerActivity();
	const { show: hasJobAlertBadge } = useJobAlertPrompt();

	const handleSwitchMode = async () => {
		if (isSwitchingMode) return;
		setIsSwitchingMode(true);
		try {
			await new Promise((resolve) => setTimeout(resolve, 500));
			await selectMode(isEmployer ? ViewModes.Worker : ViewModes.Employer);
		} finally {
			setIsSwitchingMode(false);
		}
	};

	const SwitchIcon = isEmployer ? Search : BriefcaseBusiness;
	const switchLabel = isEmployer
		? t("drawer.findJob", {
				defaultValue: "Tìm việc",
			})
		: t("drawer.employer", {
				defaultValue: "Tuyển dụng",
			});

	const roleLabel = isEmployer
		? t("common.employer", { defaultValue: "Nhà tuyển dụng" })
		: t("common.worker", { defaultValue: "Người tìm việc" });

	type NavItem = {
		key: string;
		href: string;
		title: string;
		Icon: LucideIcon;
		isActive: boolean;
		showBadge?: boolean;
		badgeCount?: number;
		isProfile?: boolean;
	};

	const navItems: NavItem[] = isEmployer
		? [
				{
					key: "employer-home",
					href: "/employer",
					title: t("drawer.jobs", { defaultValue: "Việc làm" }),
					Icon: BriefcaseBusiness,
					isActive:
						pathname === "/employer" ||
						pathname === "/employer/" ||
						pathname.startsWith("/employer/jobs") ||
						pathname.startsWith("/employer/shifts") ||
						pathname.startsWith("/employers/") ||
						pathname.startsWith("/employer/places") ||
						pathname.startsWith("/places") ||
						pathname.startsWith("/employer/groups"),
				},
				{
					key: "employer-activities",
					href: "/employer/activities",
					title: t("screens.employerPending.title", {
						defaultValue: "Chờ duyệt",
					}),
					Icon: ClipboardClock,
					showBadge: hasPendingWorkersAlert,
					isActive: pathname.startsWith("/employer/activities"),
				},
				{
					key: "employer-chat",
					href: "/employer/chat",
					title: t("drawer.chat", { defaultValue: "Nhắn tin" }),
					Icon: MessageCircleMore,
					isActive:
						pathname.startsWith("/employer/chat") ||
						((pathname.startsWith("/chat") ||
							pathname.startsWith("/report-thread")) &&
							isEmployer),
				},
				{
					key: "notifications",
					href: "/notifications",
					title: t("view:notifications.title", { defaultValue: "Thông báo" }),
					Icon: Bell,
					badgeCount: unreadCount,
					isActive: pathname.startsWith("/notifications"),
				},
				{
					key: "employer-profile",
					href: "/employer/profile",
					title: t("screens.tabs.profile", { defaultValue: "Hồ sơ" }),
					Icon: User,
					isActive:
						pathname.startsWith("/employer/profile") ||
						pathname.startsWith("/employer/places") ||
						pathname.startsWith("/places") ||
						pathname.startsWith("/employer/groups") ||
						((pathname.startsWith("/support") ||
							pathname.startsWith("/bank-accounts") ||
							pathname.startsWith("/verification") ||
							pathname.startsWith("/change-password") ||
							pathname.startsWith("/user/")) &&
							isEmployer),
					isProfile: true,
				},
			]
		: [
				{
					key: "worker-home",
					href: "/",
					title: t("screens.tabs.home", { defaultValue: "Trang chủ" }),
					Icon: Home,
					isActive:
						pathname === "/" ||
						pathname === "" ||
						pathname.startsWith("/job/") ||
						pathname.startsWith("/employers/"),
				},
				{
					key: "worker-calendar",
					href: "/calendar",
					title: t("screens.tabs.calendar", { defaultValue: "Lịch" }),
					Icon: Calendar,
					isActive:
						pathname.startsWith("/calendar") ||
						pathname.startsWith("/shifts/") ||
						pathname.startsWith("/availability"),
				},
				{
					key: "worker-chat",
					href: "/chat",
					title: t("drawer.chat", { defaultValue: "Nhắn tin" }),
					Icon: MessageCircleMore,
					isActive:
						(pathname.startsWith("/chat") ||
							pathname.startsWith("/report-thread")) &&
						!pathname.startsWith("/employer/chat"),
				},
				{
					key: "notifications",
					href: "/notifications",
					title: t("view:notifications.title", { defaultValue: "Thông báo" }),
					Icon: Bell,
					badgeCount: unreadCount,
					isActive: pathname.startsWith("/notifications"),
				},
				{
					key: "worker-profile",
					href: "/profile",
					title: t("screens.tabs.profile", { defaultValue: "Hồ sơ" }),
					Icon: User,
					showBadge: hasJobAlertBadge,
					isActive:
						pathname === "/profile" ||
						pathname.startsWith("/alerts") ||
						((pathname.startsWith("/support") ||
							pathname.startsWith("/bank-accounts") ||
							pathname.startsWith("/verification") ||
							pathname.startsWith("/change-password") ||
							pathname.startsWith("/user/")) &&
							!isEmployer) ||
						(pathname.startsWith("/profile") &&
							!pathname.startsWith("/employer/profile")),
					isProfile: true,
				},
			];

	return (
		<View
			style={{
				width: 240,
				height: "100%",
				backgroundColor: colors.background,
				borderRightWidth: StyleSheet.hairlineWidth,
				borderRightColor: colors.border,
				flexDirection: "column",
				justifyContent: "space-between",
				paddingTop: Math.max(insets.top, 24),
				paddingBottom: Math.max(insets.bottom, 24),
				paddingHorizontal: 16,
			}}
		>
			<View>
				{/* Logo / Brand Header */}
				<View
					style={{
						flexDirection: "row",
						alignItems: "center",
						gap: 10,
						paddingHorizontal: 8,
						marginBottom: 24,
					}}
				>
					<Image
						source={require("../../assets/icons/logo-mark.png")}
						style={{ width: 30, height: 30 }}
						contentFit="contain"
					/>
					<View>
						<Text
							style={{
								fontSize: 19,
								fontWeight: "700",
								color: colors.text,
								letterSpacing: -0.5,
							}}
						>
							JobFling
						</Text>
						<Text
							style={{
								fontSize: 11,
								color: colors.textMuted,
								marginTop: 1,
							}}
						>
							{roleLabel}
						</Text>
					</View>
				</View>

				{/* Nav items */}
				<View style={{ gap: 6 }}>
					{navItems.map((item) => (
						<Pressable
							key={item.key}
							onPress={() => router.navigate(item.href as any)}
							style={({ hovered }: any) => [
								{
									flexDirection: "row",
									alignItems: "center",
									paddingVertical: 10,
									paddingHorizontal: 12,
									borderRadius: 10,
									gap: 12,
									backgroundColor: item.isActive
										? (colors.primarySubtle ?? `${colors.primary}18`)
										: hovered
											? (colors.surface ?? `${colors.border}30`)
											: "transparent",
								},
								Platform.OS === "web" && ({ cursor: "pointer" } as any),
							]}
						>
							<View
								style={{
									width: 24,
									alignItems: "center",
									justifyContent: "center",
								}}
							>
								{item.isProfile && auth?.user?.image ? (
									<Image
										source={auth.user.image}
										style={{
											width: 22,
											height: 22,
											borderRadius: 11,
											borderWidth: item.isActive
												? 1.5
												: StyleSheet.hairlineWidth,
											borderColor: item.isActive
												? colors.primary
												: colors.border,
										}}
										contentFit="cover"
									/>
								) : (
									<item.Icon
										size={20}
										color={item.isActive ? colors.primary : colors.textMuted}
									/>
								)}
								{item.showBadge && (
									<View
										style={{
											position: "absolute",
											top: -2,
											right: -2,
											width: 8,
											height: 8,
											borderRadius: 4,
											backgroundColor: colors.danger,
										}}
									/>
								)}
							</View>
							<Text
								style={{
									fontSize: 14,
									fontWeight: item.isActive ? "600" : "500",
									color: item.isActive ? colors.primary : colors.text,
									flex: 1,
								}}
								numberOfLines={1}
							>
								{item.title}
							</Text>
							{item.badgeCount !== undefined && item.badgeCount > 0 && (
								<View
									style={{
										backgroundColor: colors.danger,
										paddingHorizontal: 6,
										paddingVertical: 1,
										borderRadius: 999,
									}}
								>
									<Text
										style={{
											fontSize: 11,
											color: "#fff",
											fontWeight: "600",
										}}
									>
										{item.badgeCount > 99 ? "99+" : item.badgeCount}
									</Text>
								</View>
							)}
						</Pressable>
					))}
				</View>

				{/* Optional Floating CTA Action Button in Sidebar */}
				{cta && (
					<Pressable
						onPress={cta.onPress}
						style={({ pressed, hovered }: any) => [
							{
								flexDirection: "row",
								alignItems: "center",
								justifyContent: "center",
								backgroundColor: colors.primary,
								paddingVertical: 11,
								paddingHorizontal: 16,
								borderRadius: 10,
								gap: 8,
								marginTop: 20,
								opacity: pressed ? 0.9 : hovered ? 0.95 : 1,
							},
							Platform.OS === "web" && ({ cursor: "pointer" } as any),
						]}
					>
						<cta.Icon size={18} color={colors.background} />
						<Text
							style={{
								fontSize: 14,
								fontWeight: "600",
								color: colors.background,
							}}
						>
							{cta.title}
						</Text>
					</Pressable>
				)}
			</View>

			{/* Bottom Actions & Footer */}
			<View style={{ gap: 8 }}>
				{/* Switch Account (Worker <-> Employer) */}
				<Pressable
					onPress={handleSwitchMode}
					disabled={isSwitchingMode}
					style={({ hovered }: any) => [
						{
							flexDirection: "row",
							alignItems: "center",
							paddingVertical: 10,
							paddingHorizontal: 12,
							borderRadius: 10,
							gap: 12,
							backgroundColor: hovered
								? (colors.surface ?? `${colors.border}30`)
								: "transparent",
						},
						Platform.OS === "web" && ({ cursor: "pointer" } as any),
					]}
				>
					<View
						style={{
							width: 24,
							alignItems: "center",
							justifyContent: "center",
						}}
					>
						{isSwitchingMode ? (
							<ActivityIndicator size="small" color={colors.primary} />
						) : (
							<SwitchIcon size={20} color={colors.textMuted} />
						)}
					</View>
					<Text
						style={{
							fontSize: 14,
							fontWeight: "500",
							color: colors.text,
							flex: 1,
						}}
						numberOfLines={1}
					>
						{switchLabel}
					</Text>
				</Pressable>

				{/* Download App (web only) */}
				{downloadPrompt && (
					<Pressable
						onPress={() => useDownloadPromptStore.getState().open()}
						style={({ hovered }: any) => [
							{
								flexDirection: "row",
								alignItems: "center",
								paddingVertical: 10,
								paddingHorizontal: 12,
								borderRadius: 10,
								gap: 12,
								backgroundColor: hovered
									? (colors.surface ?? `${colors.border}30`)
									: "transparent",
							},
							Platform.OS === "web" && ({ cursor: "pointer" } as any),
						]}
					>
						<View
							style={{
								width: 24,
								alignItems: "center",
								justifyContent: "center",
							}}
						>
							<Smartphone size={20} color={colors.primary} />
						</View>
						<Text
							style={{
								fontSize: 14,
								fontWeight: "500",
								color: colors.primary,
								flex: 1,
							}}
							numberOfLines={1}
						>
							{t("view:downloadPrompt.profileRow", {
								defaultValue: "Tải JobFling",
							})}
						</Text>
					</Pressable>
				)}

				<LanguageSelector />

				{/* Signed out: the way in, in the spot the sign-out row takes once in. */}
				{!auth && (
					<Pressable
						accessibilityRole="button"
						onPress={() => router.push("/signin")}
						style={({ hovered }: any) => [
							{
								flexDirection: "row",
								alignItems: "center",
								paddingVertical: 10,
								paddingHorizontal: 12,
								borderRadius: 10,
								gap: 12,
								backgroundColor: (pathname.startsWith("/signin") || pathname.startsWith("/signup")) ? (colors.primarySubtle ?? `${colors.primary}18`) : hovered ? (colors.primarySubtle ?? `${colors.primary}18`) : "transparent",
							},
							Platform.OS === "web" && ({ cursor: "pointer" } as any),
						]}
					>
						<View
							style={{
								width: 24,
								alignItems: "center",
								justifyContent: "center",
							}}
						>
							<LogIn size={20} color={colors.primary} />
						</View>
						<Text
							style={{
								fontSize: 14,
								fontWeight: "600",
								color: colors.primary,
								flex: 1,
							}}
							numberOfLines={1}
						>
							{t("auth:signin.signIn", { defaultValue: "Đăng nhập" })}
						</Text>
					</Pressable>
				)}

				{auth && (
					<Pressable
						onPress={() => setConfirmLogoutVisible(true)}
						style={({ hovered }: any) => [
							{
								flexDirection: "row",
								alignItems: "center",
								paddingVertical: 10,
								paddingHorizontal: 12,
								borderRadius: 10,
								gap: 12,
								backgroundColor: hovered
									? (colors.surface ?? `${colors.border}30`)
									: "transparent",
							},
							Platform.OS === "web" && ({ cursor: "pointer" } as any),
						]}
					>
						<View
							style={{
								width: 24,
								alignItems: "center",
								justifyContent: "center",
							}}
						>
							<LogOut size={20} color={colors.danger ?? "#ef4444"} />
						</View>
						<Text
							style={{
								fontSize: 14,
								fontWeight: "500",
								color: colors.danger ?? "#ef4444",
								flex: 1,
							}}
							numberOfLines={1}
						>
							{t("drawer.logout", { defaultValue: "Đăng xuất" })}
						</Text>
					</Pressable>
				)}

				<View style={{ paddingHorizontal: 8 }}>
					<Text style={{ fontSize: 11, color: colors.textMuted }}>
						© {new Date().getFullYear()} JobFling
					</Text>
				</View>

				<ConfirmModal
					visible={confirmLogoutVisible}
					title={t("drawer.logoutConfirmTitle")}
					description={t("drawer.logoutConfirmMessage")}
					confirmLabel={t("drawer.logout")}
					cancelLabel={t("drawer.cancel")}
					variant="destructive"
					onConfirm={async () => {
						setConfirmLogoutVisible(false);
						await signOut();
					}}
					onCancel={() => setConfirmLogoutVisible(false)}
				/>
			</View>
		</View>
	);
}
