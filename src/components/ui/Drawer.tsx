import { useRouter } from "expo-router";
import {
	type DrawerContentComponentProps,
	DrawerContentScrollView,
} from "expo-router/drawer";
import * as StoreReview from "expo-store-review";
import {
	BriefcaseBusiness,
	Contact,
	LogIn,
	LogOut,
	type LucideIcon,
	MessageCircleMore,
} from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { shadow } from "@/common/styles/shadow";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import LanguageSelector from "../LanguageSelector";
import { ConfirmModal } from "../modals/Confirm";
import ThemeSelector from "../ThemeSelector";
import Image from "./image";
import Text from "./text";
import View from "./view";

type NavIcon = LucideIcon | string;

function NavIconRenderer({
	icon,
	isActive,
}: {
	icon: NavIcon;
	isActive: boolean;
}) {
	if (typeof icon === "string") {
		return (
			<View style={styles.navImageIconWrapper}>
				<Image source={icon} style={styles.navImageIcon} contentFit="cover" />
			</View>
		);
	}
	const Icon = icon;
	return (
		<Icon
			size={18}
			color={isActive ? "#007AFF" : "#666"}
			style={styles.navIcon}
		/>
	);
}

export default function CustomDrawer({
	props,
	CTA,
	navigationItems: initialNavigationItems,
}: {
	props: DrawerContentComponentProps;
	navigationItems: {
		href: string;
		Icon: NavIcon;
		label: string;
		requiresAuth: boolean;
		badge?: boolean;
	}[];
	CTA: {
		onPress: () => void;
		Icon: LucideIcon;
		label: string;
	};
}) {
	const { t } = useTranslation();
	const insets = useSafeAreaInsets();
	const { colors } = useTheme();
	const router = useRouter();
	const {
		state: { auth, isLoading: isPending },
		signOut,
		showAuthModal,
	} = useAuth();
	const [confirmVisible, setConfirmVisible] = useState(false);
	const handleLogout = async () => {
		setConfirmVisible(false);
		await signOut();
	};

	const navigationItems: {
		href: string;
		Icon: NavIcon;
		label: string;
		requiresAuth: boolean;
		badge?: boolean;
	}[] = [
		...initialNavigationItems,
		{
			href: "/chat",
			Icon: MessageCircleMore,
			label: t("drawer.chat"),
			requiresAuth: true,
		},
		{
			href: "/contact",
			Icon: Contact,
			label: t("drawer.contact"),
			requiresAuth: false,
		},
	];

	const user = auth?.user;

	const handleRequestReview = async () => {
		if (await StoreReview.isAvailableAsync()) {
			await StoreReview.requestReview();
		}
	};

	return (
		<>
			<View style={{ ...styles.container, paddingBottom: insets.bottom }}>
				{/* Logo/Brand Header */}
				<View style={styles.logoHeaderContainer}>
					<Image
						source={require("@/../assets/icons/logo-mark.png")}
						style={styles.logoSmall}
						contentFit="contain"
					/>
					<Text style={styles.brandTextSmall}>JobFling</Text>
				</View>

				<DrawerContentScrollView {...props}>
					<View style={styles.navigationContainer}>
						{navigationItems.map((item, index) => {
							const isActive = props.state.index === index;
							const needsAuth = item.requiresAuth && !auth && !isPending;

							return (
								<TouchableOpacity
									key={item.href}
									style={[styles.navItem, isActive && styles.navItemActive]}
									onPress={() => {
										if (item.href === "review") {
											handleRequestReview();
										} else {
											router.push(item.href as any);
										}
									}}
									activeOpacity={0.7}
								>
									<View style={{ position: "relative" }}>
										<NavIconRenderer icon={item.Icon} isActive={isActive} />
										{item.badge && (
											<View
												style={{
													position: "absolute",
													top: -2,
													right: -2,
													width: 8,
													height: 8,
													borderRadius: 4,
													backgroundColor: "#ff3b30",
													borderWidth: 1.5,
													borderColor: colors.background,
												}}
											/>
										)}
									</View>
									<Text
										style={[styles.navText, isActive && styles.navTextActive]}
									>
										{item.label}
									</Text>
								</TouchableOpacity>
							);
						})}
					</View>
					<View style={styles.selectorsContainer}>
						<LanguageSelector />
						<ThemeSelector />
					</View>
				</DrawerContentScrollView>

				<View style={styles.employerButtonWrapper}>
					<TouchableOpacity
						style={styles.employerButton}
						onPress={CTA.onPress}
						activeOpacity={0.85}
					>
						<BriefcaseBusiness size={18} color="#fff" />
						<Text style={styles.employerButtonText}>{CTA.label}</Text>
					</TouchableOpacity>
				</View>

				{/* User Profile Section */}
				{user ? (
					<View style={styles.userProfileContainer}>
						<TouchableOpacity
							style={styles.userProfileButton}
							onPress={() => router.push(`/user/${user.username}` as any)}
							activeOpacity={0.7}
						>
							<View style={styles.userAvatar}>
								<Image source={user.image} style={styles.userAvatarImage} />
							</View>
							<View style={styles.userInfo}>
								<Text style={styles.userName}>{user.name}</Text>
								<Text style={styles.userUsername}>@{user.username}</Text>
							</View>
						</TouchableOpacity>

						<TouchableOpacity
							style={styles.logoutButton}
							onPress={() => setConfirmVisible(true)}
							activeOpacity={0.7}
						>
							<LogOut size={16} color="#ff3b30" />
							<Text style={styles.logoutText}>{t("drawer.logout")}</Text>
						</TouchableOpacity>
					</View>
				) : (
					<View style={styles.userProfileContainer}>
						<TouchableOpacity
							style={styles.signInButtonBottom}
							onPress={() => showAuthModal()}
							activeOpacity={0.8}
						>
							<LogIn size={16} color="#fff" />
							<Text style={styles.signInButtonBottomText}>
								{t("drawer.signIn")}
							</Text>
						</TouchableOpacity>
					</View>
				)}
			</View>

			<ConfirmModal
				visible={confirmVisible}
				title={t("drawer.logoutConfirmTitle")}
				description={t("drawer.logoutConfirmMessage")}
				confirmLabel={t("drawer.logout")}
				cancelLabel={t("drawer.cancel")}
				variant="destructive"
				onConfirm={handleLogout}
				onCancel={() => setConfirmVisible(false)}
			/>
		</>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	logoHeaderContainer: {
		flexDirection: "row",
		alignItems: "center",
		padding: 16,
		paddingTop: 40,
		borderBottomWidth: 1,
		borderBottomColor: "rgba(128,128,128,0.2)",
		gap: 8,
	},
	logoSmall: {
		width: 24,
		height: 24,
	},
	brandTextSmall: {
		fontSize: 20,
		fontWeight: "600",
	},
	navigationContainer: {
		paddingHorizontal: 12,
		paddingVertical: 16,
		gap: 4,
	},
	selectorsContainer: {
		paddingHorizontal: 12,
		paddingVertical: 8,
		flexDirection: "row",
		gap: 8,
		borderTopWidth: 1,
		borderTopColor: "rgba(128,128,128,0.2)",
		marginTop: 8,
	},
	navItem: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 16,
		paddingVertical: 12,
		borderRadius: 12,
		gap: 16,
	},
	navItemActive: {
		backgroundColor: "#007AFF15",
	},
	navIcon: {
		width: 20,
	},
	// Image-based nav icon
	navImageIconWrapper: {
		width: 20,
		height: 20,
		borderRadius: 4,
		overflow: "hidden",
	},
	navImageIcon: {
		width: 20,
		height: 20,
	},
	navText: {
		fontSize: 16,
		flex: 1,
	},
	navTextActive: {
		fontWeight: "600",
	},
	employerButtonWrapper: {
		paddingHorizontal: 16,
		paddingVertical: 8,
		borderTopWidth: 1,
		borderTopColor: "rgba(128,128,128,0.2)",
	},
	employerButton: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 10,
		paddingVertical: 14,
		paddingHorizontal: 16,
		borderRadius: 14,
		backgroundColor: "#007AFF",
		...shadow({
			color: "#007AFF",
			offsetX: 0,
			offsetY: 4,
			opacity: 0.35,
			blur: 10,
			elevation: 5,
		}),
	},
	employerButtonText: {
		fontSize: 16,
		color: "#fff",
		fontWeight: "700",
		letterSpacing: 0.3,
	},
	userProfileContainer: {
		padding: 12,
		borderTopWidth: 1,
		borderTopColor: "rgba(128,128,128,0.2)",
		gap: 8,
	},
	userProfileButton: {
		flexDirection: "row",
		alignItems: "center",
		padding: 12,
		borderRadius: 12,
		gap: 12,
	},
	userAvatar: {
		width: 40,
		height: 40,
		borderRadius: 20,
		backgroundColor: "#007AFF",
		justifyContent: "center",
		alignItems: "center",
		overflow: "hidden",
	},
	userAvatarImage: {
		width: 40,
		height: 40,
		borderRadius: 20,
	},
	userInfo: {
		flex: 1,
	},
	userName: {
		fontSize: 14,
		fontWeight: "600",
	},
	userUsername: {
		fontSize: 12,
	},
	logoutButton: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		padding: 12,
		borderRadius: 12,
		gap: 8,
		backgroundColor: "#ff3b3015",
	},
	logoutText: {
		fontSize: 14,
		fontWeight: "600",
	},
	signInButtonBottom: {
		backgroundColor: "#007AFF",
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		padding: 14,
		borderRadius: 12,
		gap: 8,
	},
	signInButtonBottomText: {
		fontSize: 16,
		color: "#fff",
		fontWeight: "600",
	},
});
