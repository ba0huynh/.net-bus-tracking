import { Image } from "expo-image";
import { Tabs, router, useNavigation } from "expo-router";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { Bell, BriefcaseBusiness, LogOut, Search, Smartphone, type LucideIcon } from "lucide-react-native";
import { Fragment, createContext, useContext, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Platform,
	Pressable,
	StyleSheet,
	useWindowDimensions,
	View,
} from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import Animated, {
	type SharedValue,
	useAnimatedStyle,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HapticTab } from "@/components/haptic-tab";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useUnreadNotificationCount } from "@/features/notification/notification.query";
import { useAppLinksStore } from "@/features/init/app-links.store";
import { useDownloadPromptStore } from "@/features/init/download-prompt.store";
import useViewMode from "@/features/view-mode/view-mode.hook";
import { ViewModes } from "@/features/view-mode/view-mode.store";
import LanguageSelector from "@/components/LanguageSelector";
import { ConfirmModal } from "@/components/modals/Confirm";
import { useTheme } from "@/hooks/contexts/theme.context";
import Text from "./ui/text";

export type BottomTabConfig = {
	name: string;
	title: string;
	Icon: LucideIcon;
	showBadge?: boolean;
};

// A floating CTA that sits in the middle of the tab bar.
// Unlike BottomTabConfig entries, it doesn't map to a route —
// it just fires a callback when pressed.
export type BottomTabCTA = {
	title: string;
	Icon: LucideIcon;
	onPress: () => void;
};

const CTA_WIDTH = 56;

// ---------- Context ----------

type TabBarContextType = {
	translateY: SharedValue<number>;
	opacity: SharedValue<number>;
	barHeight: SharedValue<number>;
	setTabBarVisible: (visible: boolean) => void;
};

const TabBarContext = createContext<TabBarContextType | null>(null);

function TabBarProvider({ children }: { children: React.ReactNode }) {
	const translateY = useSharedValue(0);
	const opacity = useSharedValue(1);
	const barHeight = useSharedValue(0);

	const setTabBarVisible = (visible: boolean) => {
		if (visible) {
			translateY.value = withTiming(0, { duration: 250 });
			opacity.value = withTiming(1, { duration: 250 });
		} else {
			translateY.value = withTiming(barHeight.value || 100, {
				duration: 250,
			});
			opacity.value = withTiming(0, { duration: 200 });
		}
	};

	const value = useRef<TabBarContextType>({
		translateY,
		opacity,
		barHeight,
		setTabBarVisible,
	}).current;

	return (
		<TabBarContext.Provider value={value}>{children}</TabBarContext.Provider>
	);
}

export function useTabBar() {
	const ctx = useContext(TabBarContext);
	if (!ctx) {
		throw new Error("useTabBar must be used within a TabBarProvider");
	}
	return ctx;
}

// ---------- CTA Button ----------

function TabBarCTA({ cta, colors }: { cta: BottomTabCTA; colors: any }) {
	const [pressed, setPressed] = useState(false);
	const scale = useSharedValue(1);
	const borderWidth = useSharedValue(3);

	const animatedButtonStyle = useAnimatedStyle(() => ({
		transform: [{ scale: scale.value }],
		borderWidth: borderWidth.value,
	}));

	const handlePressIn = () => {
		setPressed(true);
		scale.value = withTiming(0.94, { duration: 120 });
		borderWidth.value = withTiming(5, { duration: 120 });
	};

	const handlePressOut = () => {
		setPressed(false);
		scale.value = withTiming(1, { duration: 150 });
		borderWidth.value = withTiming(3, { duration: 150 });
	};

	return (
		<View
			style={{
				position: "absolute",
				alignSelf: "center",
				top: -28,
				alignItems: "center",
			}}
		>
			<Pressable
				onPress={cta.onPress}
				onPressIn={handlePressIn}
				onPressOut={handlePressOut}
				hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
			>
				<Animated.View
					style={[
						{
							width: CTA_WIDTH,
							height: CTA_WIDTH,
							borderRadius: CTA_WIDTH / 2,
							backgroundColor: colors.primary,
							borderColor: colors.background,
							justifyContent: "center",
							alignItems: "center",
							elevation: 6,
						},
						animatedButtonStyle,
					]}
				>
					<cta.Icon size={24} color={colors.background} />
				</Animated.View>
			</Pressable>

			<Text
				style={{
					paddingTop: 6,
					fontSize: 12,
					fontWeight: pressed ? "600" : "400",
					color: pressed ? colors.primary : colors.textMuted,
				}}
			>
				{cta.title}
			</Text>
		</View>
	);
}

// ---------- Custom tab row (Mobile) ----------
// We render tab buttons manually (instead of the library's BottomTabBar)
// so we can insert an invisible spacer the same width as the CTA and
// have the real tabs arrange themselves around it correctly.

function TabBarRow({
	state,
	descriptors,
	emitter,
	navigateToTab,
	colors,
	hasSpacer,
}: BottomTabBarProps & { colors: any; hasSpacer: boolean }) {
	const insets = useSafeAreaInsets();
	const routes = state.routes;
	const mid = Math.ceil(routes.length / 2);
	const leftRoutes = routes.slice(0, mid);
	const rightRoutes = routes.slice(mid);

	const renderTab = (route: (typeof routes)[number]) => {
		const { options } = descriptors[route.key];
		const routeIndex = routes.indexOf(route);
		const isFocused = state.index === routeIndex;

		const onPress = () => {
			const event = emitter.emit({
				type: "tabPress",
				target: route.key,
				canPreventDefault: true,
			});

			if (!isFocused && !event.defaultPrevented) {
				navigateToTab(route.key);
			}
		};

		return (
			<HapticTab
				key={route.key}
				onPress={onPress}
				style={{
					flex: 1,
					height: "100%",
					alignItems: "center",
					justifyContent: "center",
				}}
			>
				{options.tabBarIcon?.({
					focused: isFocused,
					color: isFocused ? colors.primary : colors.textMuted,
					size: 24,
				})}
				<Text
					style={{
						fontSize: 12,
						marginTop: 2,
						color: isFocused ? colors.primary : colors.textMuted,
					}}
				>
					{options.title}
				</Text>
			</HapticTab>
		);
	};

	return (
		<View
			style={{
				flexDirection: "row",
				height: 56 + insets.bottom,
				paddingBottom: insets.bottom,
				backgroundColor: colors.background,
			}}
		>
			{leftRoutes.map(renderTab)}
			{hasSpacer && (
				<View style={{ width: CTA_WIDTH, pointerEvents: "none" }} />
			)}
			{rightRoutes.map(renderTab)}
		</View>
	);
}

// ---------- Desktop Sidebar View ----------

function SidebarView({
	state,
	descriptors,
	emitter,
	navigateToTab,
	colors,
	cta,
	config,
}: BottomTabBarProps & {
	colors: any;
	cta?: BottomTabCTA;
	config: BottomTabConfig[];
}) {
	const insets = useSafeAreaInsets();
	const { t } = useTranslation();
	const routes = state.routes;
	const {
		state: { auth },
		signOut,
	} = useAuth();
	const [confirmLogoutVisible, setConfirmLogoutVisible] = useState(false);
	const unreadCount = useUnreadNotificationCount();
	const downloadPrompt = useAppLinksStore((state) => state.downloadPrompt);
	const { isEmployer: isEmpMode, selectMode } = useViewMode();
	const [isSwitchingMode, setIsSwitchingMode] = useState(false);

	const handleSwitchMode = async () => {
		if (isSwitchingMode) return;
		setIsSwitchingMode(true);
		try {
			await new Promise((resolve) => setTimeout(resolve, 500));
			await selectMode(isEmpMode ? ViewModes.Worker : ViewModes.Employer);
		} finally {
			setIsSwitchingMode(false);
		}
	};

	const SwitchIcon = isEmpMode ? Search : BriefcaseBusiness;
	const switchLabel = isEmpMode
		? t("drawer.findJob", {
				defaultValue: "Tìm việc",
		  })
		: t("drawer.employer", {
				defaultValue: "Tuyển dụng",
		  });

	const isEmployer = config.some((c) => c.name === "activities");
	const roleLabel = isEmployer
		? t("common.employer", { defaultValue: "Nhà tuyển dụng" })
		: t("common.worker", { defaultValue: "Người tìm việc" });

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
					{routes.map((route) => {
						const { options } = descriptors[route.key];
						const routeIndex = routes.indexOf(route);
						const isFocused = state.index === routeIndex;

						const onPress = () => {
							const event = emitter.emit({
								type: "tabPress",
								target: route.key,
								canPreventDefault: true,
							});

							if (!isFocused && !event.defaultPrevented) {
								navigateToTab(route.key);
							}
						};

						const notificationItem = auth && route.name === "profile" && (
							<Pressable
								key="sidebar-notifications"
								onPress={() => router.push("/notifications")}
								style={({ hovered }: any) => [
									{
										flexDirection: "row",
										alignItems: "center",
										paddingVertical: 10,
										paddingHorizontal: 12,
										borderRadius: 10,
										gap: 12,
										backgroundColor: hovered
											? (colors.card ?? `${colors.border}30`)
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
									<Bell size={20} color={colors.textMuted} />
									{unreadCount > 0 && (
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
										fontWeight: "500",
										color: colors.text,
										flex: 1,
									}}
									numberOfLines={1}
								>
									{t("view:notifications.title", { defaultValue: "Thông báo" })}
								</Text>
								{unreadCount > 0 && (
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
											{unreadCount > 99 ? "99+" : unreadCount}
										</Text>
									</View>
								)}
							</Pressable>
						);

						return (
							<Fragment key={route.key}>
								{notificationItem}
								<Pressable
									key={route.key}
								onPress={onPress}
								style={({ hovered }: any) => [
									{
										flexDirection: "row",
										alignItems: "center",
										paddingVertical: 10,
										paddingHorizontal: 12,
										borderRadius: 10,
										gap: 12,
										backgroundColor: isFocused
											? (colors.primarySubtle ?? `${colors.primary}18`)
											: hovered
												? (colors.card ?? `${colors.border}30`)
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
									{options.tabBarIcon?.({
										focused: isFocused,
										color: isFocused ? colors.primary : colors.textMuted,
										size: 20,
									})}
								</View>
								<Text
									style={{
										fontSize: 14,
										fontWeight: isFocused ? "600" : "500",
										color: isFocused ? colors.primary : colors.text,
										flex: 1,
									}}
									numberOfLines={1}
								>
									{options.title}
								</Text>
							</Pressable>
							</Fragment>
						);
					})}
				</View>

				{/* CTA Button in Sidebar */}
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
								? (colors.card ?? `${colors.border}30`)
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
									? (colors.card ?? `${colors.border}30`)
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
									? (colors.card ?? `${colors.border}30`)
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

// ---------- Animated tab bar ----------

function AnimatedTabBar(
	props: BottomTabBarProps & {
		cta?: BottomTabCTA;
		isDesktop?: boolean;
		config: BottomTabConfig[];
	},
) {
	const { translateY, opacity, barHeight } = useTabBar();
	const { colors } = useTheme();
	const { cta, isDesktop, config, ...tabBarProps } = props;

	// Before the desktop return: the window crossing the desktop breakpoint
	// flips `isDesktop`, and a hook skipped on one render breaks React's hook
	// order ("Expected static flag was missing").
	const animatedStyle = useAnimatedStyle(() => ({
		transform: [{ translateY: translateY.value }],
		opacity: opacity.value,
	}));

	// The sidebar comes from DesktopShell around the root stack, for the tabs and
	// every other screen alike, so on desktop there is no tab bar to draw.
	if (isDesktop) return null;

	return (
		<Animated.View
			onLayout={(e) => {
				barHeight.value = e.nativeEvent.layout.height;
			}}
			style={[animatedStyle]}
		>
			<TabBarRow {...tabBarProps} colors={colors} hasSpacer={!!cta} />

			{cta && <TabBarCTA cta={cta} colors={colors} />}
		</Animated.View>
	);
}

// ---------- Inner tabs ----------

function BottomTabInner({
	config,
	cta,
}: {
	config: BottomTabConfig[];
	cta?: BottomTabCTA;
}) {
	const { colors } = useTheme();
	const navigation = useNavigation();
	const {
		state: { auth },
	} = useAuth();
	const { isDesktop } = useResponsive();

	return (
		<Tabs
			tabBar={(props) => (
				<AnimatedTabBar
					{...props}
					cta={cta}
					isDesktop={isDesktop}
					config={config}
				/>
			)}
			screenOptions={{
				headerShown: false,
				tabBarButton: HapticTab,
				tabBarStyle: { backgroundColor: colors.background },
				tabBarActiveTintColor: colors.primary,
			}}
		>
			{config.map(({ name, title, Icon, showBadge }) => (
				<Tabs.Screen
					key={name}
					name={name}
					options={{
						title: title,
						tabBarIcon: ({ focused }) => (
							<View>
								{name === "profile" && auth?.user?.image ? (
									<Image
										source={auth.user.image}
										style={{
											width: 24,
											height: 24,
											borderRadius: 12,
											borderWidth: focused ? 1.5 : StyleSheet.hairlineWidth,
											borderColor: focused ? colors.primary : colors.border,
										}}
										contentFit="cover"
									/>
								) : (
									<Icon
										size={24}
										color={focused ? colors.primary : colors.textMuted}
									/>
								)}
								{showBadge && (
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
						),
					}}
				/>
			))}
		</Tabs>
	);
}

// ---------- Public component ----------

export default function BottomTab({
	config,
	cta,
}: {
	config: BottomTabConfig[];
	cta?: BottomTabCTA;
}) {
	return (
		<TabBarProvider>
			<BottomTabInner config={config} cta={cta} />
		</TabBarProvider>
	);
}
