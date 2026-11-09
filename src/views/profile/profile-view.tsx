import {
	router,
	useLocalSearchParams,
	usePathname,
	useSegments,
} from "expo-router";
import {
	Bell,
	BellRing,
	BriefcaseBusiness,
	Building2,
	Check,
	ChevronRight,
	Clock,
	Contact,
	CreditCard,
	EyeOff,
	FileText,
	FlaskConical,
	KeyRound,
	Languages,
	Lightbulb,
	LogOut,
	type LucideIcon,
	Moon,
	MessageSquareWarning,
	Music4,
	Pencil,
	Phone,
	RotateCcw,
	Scale,
	ScrollText,
	Search,
	Shield,
	ShieldAlert,
	ShieldCheck,
	ShieldEllipsis,
	Smartphone,
	Trash2,
	UserRound,
	Wallet,
	X,
} from "lucide-react-native";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ScrollViewInstance, ViewInstance } from "react-native";
import {
	ActivityIndicator,
	Animated,
	Dimensions,
	Linking,
	Platform,
	Pressable,
	RefreshControl,
	View as RNView,
	ScrollView,
	StyleSheet,
	TextInput,
	TouchableOpacity,
	useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { isDevelopment } from "@/common/functions/isDevelopment";
import {
	privacyPolicyUrl,
	termsOfServiceUrl,
} from "@/common/functions/privacy-policy-url";
import { IdVerificationStatusTypes } from "@/common/types/entity.type";
import {
	COMPLAINT_PROCESS_URL,
	OPERATING_RULES_URL,
	POLICIES_URL,
} from "@/constants/policy-links";
import LanguageSelector from "@/components/LanguageSelector";
import MascotLoading from "@/components/mascot/mascot-loading";
import { ConfirmModal } from "@/components/modals/Confirm";
import DeleteAccountModal from "@/components/modals/DeleteAccountModal";
import PolicyWebViewModal from "@/components/modals/PolicyWebViewModal";
import { SignInUpButtons } from "@/components/SignInUpButtons";
import ThemeSelector from "@/components/ThemeSelector";
import { Switch, useSwitchValue } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import API_ROUTES from "@/constants/route";
import { useAdsStore } from "@/features/ads/ads.store";
import AdBanner from "@/features/ads/components/ad-banner";
import { useAuth } from "@/features/auth/hooks/auth.context";
import {
	isCreditTopupPlatform,
	useCreditTopupStore,
} from "@/features/credit-topup/credit-topup.store";
import { openAppSettings, resetDevice } from "@/features/dev/reset-device";
import { useAppLinksStore } from "@/features/init/app-links.store";
import { useDownloadPromptStore } from "@/features/init/download-prompt.store";
import { notificationKeys } from "@/features/notification/notification.keys";
import { useUnreadNotificationCount } from "@/features/notification/notification.query";
import {
	findNotificationSound,
	notificationSoundNameKey,
} from "@/features/notification-sound/notification-sound.catalog";
import { useNotificationSoundStore } from "@/features/notification-sound/notification-sound.store";
import { organizationKeys } from "@/features/organization/organization.keys";
import { usePendingInvitationCount } from "@/features/organization/organization.query";
import { patchProfiles } from "@/features/profile/profile.keys";
import { useProfile } from "@/features/profile/profile.query";
import { queryClient } from "@/features/query/query-client";
import { isUserIdVerified } from "@/features/verification/verification-status";
import useViewMode from "@/features/view-mode/view-mode.hook";
import { ViewModes } from "@/features/view-mode/view-mode.store";
import { useTheme } from "@/hooks/contexts/theme.context";
import useResponsive from "@/hooks/responsive.hook";
import api from "@/utils/api";
import ProfileHeader from "@/views/profile/components/Header";
import { useJobAlertPrompt } from "../job-alert/hooks/job-alert-need-configure.hook";

/** Colour treatment of a row: neutral, destructive or highlighted. */
type Tone = "default" | "danger" | "primary";

// ─── Building blocks ─────────────────────────────────────────────────────────

const Card = ({ children }: { children: ReactNode }) => {
	return (
		<View surface="transparent" style={styles.card}>
			{children}
		</View>
	);
};

const Section = ({
	title,
	children,
}: {
	title: string;
	children: ReactNode;
}) => (
	<View surface="transparent" style={styles.section}>
		<Text variant="muted" style={styles.sectionTitle}>
			{title}
		</Text>
		<Card>{children}</Card>
	</View>
);

/** Tinted square that holds the icon of a row. */
const IconChip = ({ icon: Icon, tone }: { icon: LucideIcon; tone: Tone }) => {
	const { colors } = useTheme();
	const tint = tone === "danger" ? colors.danger : colors.primary;
	const background =
		tone === "danger"
			? colors.dangerSubtle
			: tone === "primary"
				? colors.primarySubtle
				: colors.primaryMuted;

	return (
		<View style={[styles.iconChip, { backgroundColor: background }]}>
			<Icon size={16} color={tint} />
		</View>
	);
};

type SettingsRowProps = {
	icon: LucideIcon;
	label: string;
	tone?: Tone;
	onPress?: () => void;
	right?: ReactNode;
	showChevron?: boolean;
	highlighted?: boolean;
};

const SettingsRow = ({
	icon,
	label,
	tone = "default",
	onPress,
	right,
	showChevron = !!onPress,
	highlighted = false,
}: SettingsRowProps) => {
	const { colors } = useTheme();
	const labelColor =
		tone === "danger"
			? colors.danger
			: tone === "primary"
				? colors.primary
				: colors.text;

	const content = (
		<>
			{highlighted && <HighlightPulse />}
			<IconChip icon={icon} tone={tone} />
			<Text style={[styles.label, { color: labelColor }]} numberOfLines={1}>
				{label}
			</Text>
			<View surface="transparent" style={styles.rightRow}>
				{right}
				{showChevron && <ChevronRight size={16} color={colors.textMuted} />}
			</View>
		</>
	);

	if (!onPress) {
		return (
			<View surface="transparent" style={styles.row}>
				{content}
			</View>
		);
	}

	return (
		<Pressable
			onPress={onPress}
			style={({
				pressed,
				hovered,
			}: {
				pressed: boolean;
				hovered?: boolean;
			}) => [
				styles.row,
				(pressed || hovered) && { backgroundColor: colors.surface },
			]}
		>
			{content}
		</Pressable>
	);
};

const Badge = ({
	label,
	tone,
}: {
	label: string;
	tone: "success" | "warning" | "info";
}) => {
	const { colors } = useTheme();
	// `info` reads as "in progress, nothing to do" — deliberately not the amber
	// of a state the user is expected to act on.
	const color =
		tone === "success"
			? colors.success
			: tone === "info"
				? colors.primary
				: colors.warning;
	return (
		<View style={[styles.badge, { backgroundColor: color + "1A" }]}>
			<Text style={[styles.badgeText, { color }]}>{label}</Text>
		</View>
	);
};

/**
 * Pulses behind a row the user was sent here to find, so they spot it — and
 * know where it is next time.
 */
const HighlightPulse = () => {
	const { colors } = useTheme();
	const pulse = useRef(new Animated.Value(0)).current;
	useEffect(() => {
		const animation = Animated.loop(
			Animated.sequence([
				Animated.timing(pulse, {
					toValue: 1,
					duration: 450,
					useNativeDriver: false,
				}),
				Animated.timing(pulse, {
					toValue: 0,
					duration: 450,
					useNativeDriver: false,
				}),
			]),
			{ iterations: 3 },
		);
		animation.start();
		return () => animation.stop();
	}, [pulse]);
	return (
		<Animated.View
			style={[
				StyleSheet.absoluteFill,
				{
					pointerEvents: "none",
					backgroundColor: colors.primary,
					borderRadius: 10,
					opacity: pulse.interpolate({
						inputRange: [0, 1],
						outputRange: [0, 0.2],
					}),
				},
			]}
		/>
	);
};

const BadgeDot = () => {
	const { colors } = useTheme();
	return <View style={[styles.dot, { backgroundColor: colors.danger }]} />;
};

type SettingsItem = {
	key: string;
	icon: LucideIcon;
	label: string;
	onPress?: () => void;
	right?: ReactNode;
	showChevron?: boolean;
	tone?: Tone;
	hidden?: boolean;
};

// ─── View ────────────────────────────────────────────────────────────────────

const ProfileView = () => {
	const { colors, isDark } = useTheme();
	const { t, i18n } = useTranslation();
	const {
		state: { auth, isLoading: isPendingAuth },
		updateUser,
		patchUser,
		signOut,
	} = useAuth();
	const username =
		useLocalSearchParams<{ username?: string }>().username ??
		auth?.user.username;
	const insets = useSafeAreaInsets();
	const isOwner = auth?.user.username === username;
	const { isDesktop } = useResponsive();

	// `?highlight=alerts`: sent here to find a row (the job-alert prompt on the
	// home feed does this). Scrolled into view, then pulsed.
	const highlight = useLocalSearchParams<{ highlight?: string }>().highlight;
	const scrollRef = useRef<ScrollViewInstance>(null);
	const scrollOffsetRef = useRef(0);
	const highlightTargetRef = useRef<ViewInstance>(null);
	const [highlightedKey, setHighlightedKey] = useState<string | null>(null);
	// Started from the row's own layout, not a timer on arrival: while the
	// profile is still loading the list is not on screen, and a timer that fired
	// then found nothing to scroll to and gave up.
	const highlightStartedRef = useRef(false);
	const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	useEffect(() => {
		highlightStartedRef.current = false;
	}, [highlight]);
	useEffect(
		() => () => {
			if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
		},
		[],
	);
	const handleHighlightTargetLayout = () => {
		if (!highlight || highlightStartedRef.current) return;
		highlightStartedRef.current = true;
		// A beat for the tab switch and the rows above it to settle.
		highlightTimerRef.current = setTimeout(() => {
			highlightTargetRef.current?.measureInWindow((_x, y) => {
				// A third of the way down the screen rather than flush with the top.
				const target =
					scrollOffsetRef.current + y - Dimensions.get("window").height / 3;
				scrollRef.current?.scrollTo({ y: Math.max(0, target), animated: true });
				setHighlightedKey(highlight);
			});
			// Spent: coming back to the tab later should not do it again.
			router.setParams({ highlight: undefined });
		}, 300);
	};
	useEffect(() => {
		if (!highlightedKey) return;
		const timer = setTimeout(() => setHighlightedKey(null), 3200);
		return () => clearTimeout(timer);
	}, [highlightedKey]);
	const creditTopup = useCreditTopupStore((state) => state.creditTopup);
	const { data: user, refetch: refetchProfile } = useProfile(username);

	// Pull to refresh: the profile and the counts behind the menu's dots.
	const [isRefreshing, setIsRefreshing] = useState(false);
	const handleRefresh = async () => {
		setIsRefreshing(true);
		try {
			await Promise.all([
				refetchProfile(),
				queryClient.refetchQueries({ queryKey: notificationKeys.unreadCount }),
				queryClient.refetchQueries({ queryKey: organizationKeys.list }),
			]);
		} finally {
			setIsRefreshing(false);
		}
	};

	// Same needs-attention logic as the alerts nav item in the drawer
	const { show: hasAlertBadge } = useJobAlertPrompt();

	// From the server: the list is capped at 200, so counting unread rows
	// client-side would undercount anyone past that.
	// Kept current by the cache: read on mount, again when the app comes back,
	// and whenever a push or a top-up says something new arrived.
	const unreadCount = useUnreadNotificationCount();

	// An invitation is anything still `pending` in the list — worth a dot,
	// since nothing else tells the user they have one.
	const pendingInvites = usePendingInvitationCount();

	// Ads: the consent form only exists where UMP requires one, so the row
	// stays hidden everywhere else.
	const canShowAdPrivacyOptions = useAdsStore(
		(state) => state.canShowPrivacyOptions,
	);

	// Web build only: the page listing both stores, from the `app_download_url`
	// business setting.
	const downloadPrompt = useAppLinksStore((state) => state.downloadPrompt);

	const selectedSound = findNotificationSound(
		useNotificationSoundStore((state) => state.selectedId),
	);

	const allowDMDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	// What the two account switches show: set with the tap, so iOS does not
	// snap them back while the cached profile catches up — see useSwitchValue.
	const [allowDMValue, setAllowDMValue] = useSwitchValue(
		user?.allowDirectMessages ?? false,
	);
	const [allowCallsValue, setAllowCallsValue] = useSwitchValue(
		user?.allowCalls ?? true,
	);
	const allowCallsDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(
		null,
	);
	/** The value the auto-hide switch is asking for; `null` when nothing is. */
	const [pendingAutoHide, setPendingAutoHide] = useState<boolean | null>(null);
	const [showDeleteModal, setShowDeleteModal] = useState(false);
	const [confirmLogoutVisible, setConfirmLogoutVisible] = useState(false);
	const [confirmResetVisible, setConfirmResetVisible] = useState(false);
	const [languageModalOpen, setLanguageModalOpen] = useState(false);
	const [themeModalOpen, setThemeModalOpen] = useState(false);
	const { selectMode } = useViewMode();
	const segments = useSegments();
	const pathname = usePathname();
	const isEmployer =
		segments[0] === "employer" || pathname.startsWith("/employer");
	const [isSwitchingMode, setIsSwitchingMode] = useState(false);
	const isMountedRef = useRef(true);

	useEffect(() => {
		isMountedRef.current = true;
		return () => {
			isMountedRef.current = false;
		};
	}, []);

	useEffect(() => {
		if (isSwitchingMode) {
			const timer = setTimeout(() => {
				if (isMountedRef.current) {
					setIsSwitchingMode(false);
				}
			}, 3000);
			return () => clearTimeout(timer);
		}
	}, [isSwitchingMode]);

	const handleSwitchMode = async () => {
		if (isSwitchingMode) return;
		setIsSwitchingMode(true);
		try {
			// 1s delay for transition feedback so the spinner is visible and abrupt switching is avoided
			await new Promise((resolve) => setTimeout(resolve, 1000));
			await selectMode(isEmployer ? ViewModes.Worker : ViewModes.Employer);
		} catch {
			if (isMountedRef.current) {
				setIsSwitchingMode(false);
			}
		}
	};
	const [isEditingName, setIsEditingName] = useState(false);
	const [nameInput, setNameInput] = useState("");
	const [isSavingName, setIsSavingName] = useState(false);
	const [policyModal, setPolicyModal] = useState<{
		visible: boolean;
		url: string;
		title: string;
	}>({
		visible: false,
		url: "",
		title: "",
	});

	const openPolicy = (url: string, title: string) => {
		if (Platform.OS === "web") {
			Linking.openURL(url).catch(() => {});
			return;
		}
		setPolicyModal({ visible: true, url, title });
	};

	/**
	 * Requests deletion. The server only marks the account; it is removed for
	 * good by a daily job once 30 days have passed, and can be cancelled until
	 * then from the row this turns into.
	 *
	 * Guarded against a second tap while the first is in flight, and the row
	 * only flips once the server has agreed — a failure used to be an unhandled
	 * rejection that left the modal open with no word of what went wrong.
	 */
	const isDeletingRef = useRef(false);
	const handleDeleteAccount = async () => {
		if (!auth || isDeletingRef.current) return;
		isDeletingRef.current = true;
		try {
			// `api.fetch` resolves on any status, so a refusal has to be checked
			// here — otherwise a 500 would still show the account as pending.
			const res = await api.fetch(API_ROUTES.users.route, {
				method: "DELETE",
				token: auth.session.token,
			});
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			patchProfiles(
				(u) => u.username === username,
				() => ({ deletedAt: new Date().toISOString() }),
			);
			setShowDeleteModal(false);
		} catch (e) {
			console.error("Failed to request account deletion", e);
			Toast.show({ type: "error", text1: t("screens.deleteAccount.failed") });
		} finally {
			isDeletingRef.current = false;
		}
	};

	const handleCancelDeleteAccount = async () => {
		if (!auth) return;
		try {
			const res = await api.fetch(API_ROUTES.users.delete, {
				method: "DELETE",
				token: auth.session.token,
			});
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			patchProfiles(
				(u) => u.username === username,
				() => ({ deletedAt: null }),
			);
		} catch (e) {
			console.error("Failed to cancel account deletion", e);
			Toast.show({
				type: "error",
				text1: t("screens.deleteAccount.cancelFailed"),
			});
		}
	};

	const handleToggleAllowDM = (checked: boolean) => {
		setAllowDMValue(checked);
		patchProfiles(
			(u) => u.username === username,
			() => ({ allowDirectMessages: checked }),
		);

		if (allowDMDebounceRef.current) clearTimeout(allowDMDebounceRef.current);

		allowDMDebounceRef.current = setTimeout(async () => {
			try {
				await updateUser({ allowDirectMessages: checked });
			} catch (e) {
				console.error("Failed to update allowDirectMessages", e);
			}
		}, 1000);
	};

	/**
	 * Mirrors the direct-messages switch, down to the debounce: both are a
	 * single boolean on the account, and both should move under the finger
	 * rather than after a round trip.
	 */
	const handleToggleAllowCalls = (checked: boolean) => {
		setAllowCallsValue(checked);
		patchProfiles(
			(u) => u.username === username,
			() => ({ allowCalls: checked }),
		);
		// Also on the session user: the chat screen reads the cached profile, but
		// the call permission the server computes is keyed off the account, so the
		// two must not disagree while the request is in flight.
		patchUser({ allowCalls: checked });

		if (allowCallsDebounceRef.current)
			clearTimeout(allowCallsDebounceRef.current);

		allowCallsDebounceRef.current = setTimeout(async () => {
			try {
				await updateUser({ allowCalls: checked });
			} catch (e) {
				console.error("Failed to update allowCalls", e);
			}
		}, 1000);
	};

	/**
	 * Auto-hide changes what the worker sees without them acting again, and
	 * switching it back off restores nothing — so the switch only ever asks.
	 * The modal carries what the row has no room to say, and nothing is written
	 * until it is confirmed.
	 */
	const handleToggleAutoHideOnExit = (checked: boolean) => {
		setPendingAutoHide(checked);
	};

	const handleConfirmAutoHideOnExit = async () => {
		const checked = pendingAutoHide;
		setPendingAutoHide(null);
		if (checked === null) return;
		// Lives on the session user, not the profile one: it is private to the
		// account, so the public profile endpoint never carries it. Patched
		// locally first so the switch moves with the tap, and put back if the
		// save fails.
		patchUser({ autoHideOnExit: checked });
		try {
			await updateUser({ autoHideOnExit: checked });
		} catch (e) {
			console.error("Failed to update autoHideOnExit", e);
			patchUser({ autoHideOnExit: !checked });
		}
	};

	const handleLogout = async () => {
		setConfirmLogoutVisible(false);
		await signOut();
	};

	useEffect(() => {
		if (!auth) return;
		patchProfiles(
			(u) => u.id === auth.user.id,
			() => ({ image: auth.user.image, name: auth.user.name }),
		);
	}, [auth]);

	const handleStartEditName = () => {
		setNameInput(user?.name ?? "");
		setIsEditingName(true);
	};

	const handleCancelEditName = () => {
		setIsEditingName(false);
		setNameInput("");
	};

	const handleSaveName = async () => {
		const name = nameInput.trim();
		if (!name || !auth) return;
		setIsSavingName(true);
		await updateUser({ name });
		setIsSavingName(false);
		setIsEditingName(false);
	};

	// Loading until it is known who is here: while the saved session is still
	// being read there is no username yet, and falling through showed the
	// sign-in buttons to someone signed in, for a moment, on every reload.
	if (isPendingAuth || (!user && username)) {
		return (
			<View surface="background" style={styles.centered}>
				<MascotLoading title={t("screens.mascotLoading.profile")} />
			</View>
		);
	}

	// ---- Account rows (identity / account) ----
	const accountItems: SettingsItem[] = user
		? (
				[
					// Three states, not two: a user whose documents are with a reviewer
					// has already done their part, so the row must not send them back to
					// the form. Anything unrecognised falls through to `unverified`.
					isUserIdVerified(user)
						? {
								key: "idVerification",
								icon: ShieldCheck,
								label: t("screens.userProfile.idVerification"),
								// Pressable for the owner even though there is nothing to
								// verify: this is the way to the code someone else scans.
								onPress: isOwner
									? () => router.push("/verification")
									: undefined,
								right: (
									<Badge
										tone="success"
										label={t("screens.userProfile.verified")}
									/>
								),
								showChevron: isOwner,
							}
						: user.idVerificationStatus === IdVerificationStatusTypes.Pending
							? {
									key: "idVerification",
									icon: ShieldEllipsis,
									label: t("screens.userProfile.idVerification"),
									// Nothing to do but wait — but the owner can still open it to
									// see the photos they sent: the verification screen shows its
									// pending state with the submitted card, not the form.
									onPress: isOwner
										? () => router.push("/verification")
										: undefined,
									right: (
										<Badge
											tone="info"
											label={t("screens.userProfile.verificationPending")}
										/>
									),
									showChevron: isOwner,
								}
							: {
									key: "idVerification",
									icon: ShieldAlert,
									label: t("screens.userProfile.idVerification"),
									onPress: isOwner
										? () => router.push("/verification")
										: undefined,
									right: (
										<Badge
											tone="warning"
											label={t("screens.userProfile.notVerified")}
										/>
									),
								},
					{
						key: "jobHistory",
						icon: Clock,
						label: t("screens.userProfile.jobHistory"),
						onPress: () => router.push(`/user/${user.username}/history`),
					},
					{
						key: "bankAccounts",
						icon: CreditCard,
						label: t("screens.userProfile.bankAccounts"),
						onPress: () => router.push("/bank-accounts"),
						hidden: !isOwner || isEmployer,
					},
					{
						key: "creditTopup",
						icon: Wallet,
						label: t("view:creditTopup.profileRow"),
						onPress: () => router.push("/credit-topup"),
						// The balance comes from the session user: `user` here is the
						// profile being viewed, and only the owner sees this row anyway.
						right: (
							<Text variant="muted" style={styles.rowValue}>
								{Math.round(auth?.user.credits ?? 0).toLocaleString("vi-VN")}
							</Text>
						),
						// Hidden across all platforms (Android, iOS, Web) as requested - code kept intact:
						hidden:
							true ||
							!isOwner ||
							!isCreditTopupPlatform ||
							!creditTopup ||
							auth?.user.topupCode == null,
					},
					{
						key: "allowDM",
						icon: Contact,
						label: t("screens.userProfile.allowDirectMessages"),
						onPress: () => handleToggleAllowDM(!allowDMValue),
						right: (
							<Switch
								checked={allowDMValue}
								style={{ pointerEvents: "none" }}
							/>
						),
						showChevron: false,
						hidden: !isOwner,
					},
					{
						key: "allowCalls",
						icon: Phone,
						label: t("screens.userProfile.allowCalls"),
						onPress: () => handleToggleAllowCalls(!allowCallsValue),
						right: (
							<Switch
								checked={allowCallsValue}
								style={{ pointerEvents: "none" }}
							/>
						),
						showChevron: false,
						hidden: !isOwner,
					},
					user.deletedAt
						? {
								key: "deleteAccount",
								icon: RotateCcw,
								label: t("screens.userProfile.cancelDelete"),
								onPress: handleCancelDeleteAccount,
								tone: "primary",
								hidden: !isOwner,
							}
						: {
								key: "deleteAccount",
								icon: Trash2,
								label: t("screens.userProfile.deleteAccount"),
								onPress: () => setShowDeleteModal(true),
								tone: "danger",
								hidden: !isOwner,
							},
				] as SettingsItem[]
			).filter((item) => !item.hidden)
		: [];

	// ---- Settings that act on the signed-in account ----
	// Everything here reads or writes something server-side, so the whole group
	// is dropped while signed out rather than leading to a screen that cannot
	// load.
	const accountSettingsItems: SettingsItem[] = (
		[
			{
				key: "notifications",
				icon: Bell,
				label: t("view:notifications.title"),
				onPress: () => router.push("/notifications"),
				right: unreadCount > 0 ? <BadgeDot /> : undefined,
				hidden: !auth || isDesktop,
			},
			{
				key: "organizations",
				icon: Building2,
				label: t("view:organizations.title"),
				onPress: () => router.push("/organizations"),
				right: pendingInvites > 0 ? <BadgeDot /> : undefined,
				hidden: !auth || !isEmployer,
			},
			{
				key: "password",
				icon: KeyRound,
				// Neutrally labelled: whether this sets a first password or changes an
				// existing one is only known once the screen asks the server.
				label: t("view:changePassword.title"),
				onPress: () => router.push("/change-password"),
				hidden: !auth,
			},
			{
				key: "adPrivacy",
				icon: ShieldEllipsis,
				label: t("view:ads.privacyOptions"),
				onPress: () => useAdsStore.getState().showPrivacyOptions(),
				// Only where UMP says a way back into the form is required — the EEA and
				// some US states. Elsewhere there is no form to reopen.
				hidden: !canShowAdPrivacyOptions,
			},
			{
				key: "alerts",
				icon: BellRing,
				label: t("screens.userProfile.jobAlerts", "Job Alerts"),
				onPress: () => router.push("/alerts"),
				right: hasAlertBadge ? <BadgeDot /> : undefined,
				hidden: !auth || isEmployer,
			},
			{
				key: "autoHideOnExit",
				icon: EyeOff,
				label: t("screens.userProfile.autoHideOnExit"),
				// The row asks, not the switch. A tapped iOS switch flips its thumb
				// natively before anything can stop it, so it twitched every time the
				// modal opened. Display-only here, it moves once — when the change is
				// confirmed and the saved value changes.
				onPress: () =>
					handleToggleAutoHideOnExit(!(auth?.user.autoHideOnExit ?? false)),
				right: (
					<Switch
						checked={auth?.user.autoHideOnExit ?? false}
						style={{ pointerEvents: "none" }}
					/>
				),
				showChevron: false,
				hidden: !auth || isEmployer,
			},
			{
				key: "suggestion",
				icon: Lightbulb,
				label: t("view:suggestion.title"),
				onPress: () => router.push("/suggestion"),
				// Signed-in only: a suggestion is stored against its author.
				hidden: !auth,
			},
			{
				key: "logout",
				icon: LogOut,
				label: t("drawer.logout"),
				onPress: () => setConfirmLogoutVisible(true),
				tone: "danger",
				showChevron: false,
				hidden: !auth || isDesktop,
			},
		] as SettingsItem[]
	).filter((item) => !item.hidden);

	// ---- Settings that live on the device: no account needed ----
	const appSettingsItems: SettingsItem[] = (
		[
			{
				key: "viewMode",
				icon: isEmployer ? Search : BriefcaseBusiness,
				label: isEmployer
					? t("screens.userProfile.switchToWorker")
					: t("screens.userProfile.switchToEmployer"),
				onPress: isSwitchingMode ? undefined : handleSwitchMode,
				right: isSwitchingMode ? (
					<ActivityIndicator size="small" color={colors.primary} />
				) : undefined,
				showChevron: !isSwitchingMode,
				hidden: isDesktop,
			},
			{
				key: "language",
				icon: Languages,
				label: t("screens.userProfile.language"),
				onPress: () => setLanguageModalOpen(true),
				right: (
					<LanguageSelector
						isOpen={languageModalOpen}
						onOpenChange={setLanguageModalOpen}
						interactive={false}
					/>
				),
				showChevron: false,
				hidden: isDesktop,
			},
			{
				key: "theme",
				icon: Moon,
				label: t("screens.userProfile.theme"),
				onPress: () => setThemeModalOpen(true),
				right: (
					<ThemeSelector
						isOpen={themeModalOpen}
						onOpenChange={setThemeModalOpen}
						interactive={false}
					/>
				),
				showChevron: false,
			},
			{
				key: "notificationSound",
				icon: Music4,
				label: t("view:notificationSound.title"),
				onPress: () => router.push("/notification-sound"),
				right: selectedSound ? (
					<Text variant="muted" style={styles.rowValue} numberOfLines={1}>
						{t(notificationSoundNameKey(selectedSound), {
							defaultValue: selectedSound.name,
						})}
					</Text>
				) : undefined,
				hidden: isDesktop,
			},
			{
				key: "downloadApp",
				icon: Smartphone,
				label: t("view:downloadPrompt.profileRow"),
				// The same invitation the web build shows on its own after a while,
				// on demand. Only in the web build — someone reading this in the app
				// already has it.
				onPress: () => useDownloadPromptStore.getState().open(),
				tone: "primary",
				hidden: Platform.OS !== "web" || !downloadPrompt || isDesktop,
			},
			{
				key: "contact",
				icon: Contact,
				label: t("screens.userProfile.contact"),
				onPress: () => router.push("/contact"),
			},
			{
				key: "devAccount",
				icon: FlaskConical,
				// Untranslated on purpose: it never reaches a released build.
				label: "Account switcher (dev)",
				onPress: () => router.push("/dev-account"),
				hidden: !isDevelopment(),
			},
			{
				key: "devReset",
				icon: RotateCcw,
				// Untranslated on purpose, like the switcher above: development only.
				label: "Reset app like a fresh install (dev)",
				onPress: () => setConfirmResetVisible(true),
				tone: "danger",
				showChevron: false,
				hidden: !isDevelopment(),
			},
			{
				key: "devPermissions",
				icon: ShieldAlert,
				// An app cannot take back its own permissions; the system screen can.
				label: "App permissions in system settings (dev)",
				onPress: () => openAppSettings(),
				hidden: !isDevelopment() || Platform.OS === "web",
			},
		] as SettingsItem[]
	).filter((item) => !item.hidden);

	// ---- Legal & Policies: accessible whether signed in or signed out ----
	const legalItems: SettingsItem[] = [
		{
			key: "termsOfService",
			icon: FileText,
			label: t("screens.userProfile.termsOfService"),
			onPress: () =>
				openPolicy(
					termsOfServiceUrl(),
					t("screens.userProfile.termsOfService"),
				),
		},
		{
			key: "privacyPolicy",
			icon: Shield,
			label: t("screens.userProfile.privacyPolicy"),
			onPress: () =>
				openPolicy(
					privacyPolicyUrl(i18n.language),
					t("screens.userProfile.privacyPolicy"),
				),
		},
		// Required by Bộ Công Thương (Nghị định 248/2026/NĐ-CP): the operating
		// rules, how to complain, and the policy index. Both modes see them.
		{
			key: "operatingRules",
			icon: ScrollText,
			label: t("screens.userProfile.operatingRules"),
			onPress: () =>
				openPolicy(
					OPERATING_RULES_URL,
					t("screens.userProfile.operatingRules"),
				),
		},
		{
			key: "complaintProcess",
			icon: MessageSquareWarning,
			label: t("screens.userProfile.complaintProcess"),
			onPress: () =>
				openPolicy(
					COMPLAINT_PROCESS_URL,
					t("screens.userProfile.complaintProcess"),
				),
		},
		{
			key: "policies",
			icon: Scale,
			label: t("screens.userProfile.policies"),
			onPress: () =>
				openPolicy(POLICIES_URL, t("screens.userProfile.policies")),
		},
	];

	const renderItems = (items: SettingsItem[]) =>
		items.map((item) => {
			const isHighlighted = item.key === highlightedKey;
			const row = (
				<SettingsRow
					key={item.key}
					icon={item.icon}
					label={item.label}
					tone={item.tone}
					onPress={item.onPress}
					right={item.right}
					showChevron={item.showChevron}
					highlighted={isHighlighted}
				/>
			);
			// The row being looked for: measured to scroll to, and pulsed.
			if (item.key !== highlight && !isHighlighted) return row;
			return (
				<RNView
					key={item.key}
					ref={highlightTargetRef}
					collapsable={false}
					onLayout={handleHighlightTargetLayout}
				>
					{row}
				</RNView>
			);
		});

	return (
		<>
			<ScrollView
				ref={scrollRef}
				onScroll={(e) => {
					scrollOffsetRef.current = e.nativeEvent.contentOffset.y;
				}}
				scrollEventThrottle={32}
				style={[styles.container, { backgroundColor: colors.background }]}
				contentContainerStyle={[
					styles.content,
					{ paddingBottom: insets.bottom + 96, paddingTop: insets.top + 32 },
				]}
				refreshControl={
					<RefreshControl
						refreshing={isRefreshing}
						onRefresh={handleRefresh}
						tintColor={colors.primary}
						colors={[colors.primary]}
						// Below the status bar rather than under it.
						progressViewOffset={insets.top}
					/>
				}
			>
				<View surface="transparent" style={styles.stackLayout}>
					{user ? (
						<ProfileHeader user={user} />
					) : (
						<View
							surface="transparent"
							style={[
								styles.signedOutCard,
								{
									backgroundColor: isDark ? colors.surface : "#ffffff",
									borderColor: colors.border,
								},
							]}
						>
							<View
								style={[
									styles.signedOutIcon,
									{ backgroundColor: colors.primaryMuted },
								]}
							>
								<UserRound size={26} color={colors.primary} />
							</View>
							<Text variant="subheading" style={styles.signedOutTitle}>
								{t("screens.userProfile.signedOutTitle")}
							</Text>
							<Text variant="muted" style={styles.signedOutDescription}>
								{t("screens.userProfile.signedOutDescription")}
							</Text>
							<SignInUpButtons />
						</View>
					)}

					{/* Account */}
					{user && (
						<Section title={t("screens.userProfile.sectionAccount")}>
							{/* Name row stays custom — it has its own edit mode */}
							{isOwner && !isEditingName ? (
								<Pressable
									onPress={handleStartEditName}
									style={({
										pressed,
										hovered,
									}: {
										pressed: boolean;
										hovered?: boolean;
									}) => [
										styles.row,
										(pressed || hovered) && { backgroundColor: colors.surface },
									]}
								>
									<IconChip icon={UserRound} tone="default" />
									<Text style={[styles.label, { color: colors.text }]}>
										{t("screens.userProfile.name")}
									</Text>
									<View surface="transparent" style={styles.rightRow}>
										<Text
											variant="muted"
											style={styles.rowValue}
											numberOfLines={1}
										>
											{user.name}
										</Text>
										<TouchableOpacity
											onPress={handleStartEditName}
											hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
										>
											<Pencil size={15} color={colors.textMuted} />
										</TouchableOpacity>
									</View>
								</Pressable>
							) : (
								<View surface="transparent" style={styles.row}>
									<IconChip icon={UserRound} tone="default" />
									<Text style={[styles.label, { color: colors.text }]}>
										{t("screens.userProfile.name")}
									</Text>

									{isOwner && isEditingName ? (
										<View surface="transparent" style={styles.rightRow}>
											<TextInput
												style={[
													styles.nameInput,
													{
														color: colors.text,
														borderBottomColor: colors.primary,
													},
												]}
												value={nameInput}
												onChangeText={setNameInput}
												autoFocus
												returnKeyType="done"
												onSubmitEditing={handleSaveName}
											/>
											<TouchableOpacity
												onPress={handleSaveName}
												disabled={isSavingName || !nameInput.trim()}
												hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
											>
												{isSavingName ? (
													<ActivityIndicator
														size="small"
														color={colors.primary}
													/>
												) : (
													<Check size={18} color={colors.primary} />
												)}
											</TouchableOpacity>
											<TouchableOpacity
												onPress={handleCancelEditName}
												hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
											>
												<X size={18} color={colors.textMuted} />
											</TouchableOpacity>
										</View>
									) : (
										<View surface="transparent" style={styles.rightRow}>
											<Text
												variant="muted"
												style={styles.rowValue}
												numberOfLines={1}
											>
												{user.name}
											</Text>
										</View>
									)}
								</View>
							)}

							{renderItems(accountItems)}
						</Section>
					)}

					{/* Settings tied to the account — signing out empties this group */}
					{accountSettingsItems.length > 0 && (
						<Section title={t("screens.userProfile.sectionAccountSettings")}>
							{renderItems(accountSettingsItems)}
						</Section>
					)}

					{/* Settings that work signed out too */}
					<Section title={t("screens.userProfile.sectionAppSettings")}>
						{renderItems(appSettingsItems)}
					</Section>

					{/* Legal & Policies */}
					<Section title={t("screens.userProfile.sectionLegal")}>
						{renderItems(legalItems)}
					</Section>

					{/* Below every setting, so it never sits beside a row someone means
            to tap. The list's 24px gap keeps it clear of the last row; it
            renders nothing until it has an ad to show. */}
					<AdBanner style={styles.ad} />
				</View>
			</ScrollView>

			<PolicyWebViewModal
				visible={policyModal.visible}
				url={policyModal.url}
				title={policyModal.title}
				onClose={() => setPolicyModal((prev) => ({ ...prev, visible: false }))}
			/>

			<DeleteAccountModal
				visible={showDeleteModal}
				onVisibleChange={setShowDeleteModal}
				onConfirm={handleDeleteAccount}
			/>

			{/* Both directions ask, and each says the thing that surprises people
          about that direction: turning it on hides listings without another
          tap, turning it off leaves everything already hidden where it is. */}
			<ConfirmModal
				visible={pendingAutoHide !== null}
				title={t(
					pendingAutoHide
						? "screens.userProfile.autoHideOnExitEnableTitle"
						: "screens.userProfile.autoHideOnExitDisableTitle",
				)}
				description={t(
					pendingAutoHide
						? "screens.userProfile.autoHideOnExitEnableDescription"
						: "screens.userProfile.autoHideOnExitDisableDescription",
				)}
				onConfirm={handleConfirmAutoHideOnExit}
				onCancel={() => setPendingAutoHide(null)}
			/>

			<ConfirmModal
				visible={confirmLogoutVisible}
				title={t("drawer.logoutConfirmTitle")}
				description={t("drawer.logoutConfirmMessage")}
				confirmLabel={t("drawer.logout")}
				cancelLabel={t("drawer.cancel")}
				variant="destructive"
				onConfirm={handleLogout}
				onCancel={() => setConfirmLogoutVisible(false)}
			/>

			{isDevelopment() && (
				<ConfirmModal
					visible={confirmResetVisible}
					title="Reset the app?"
					description="Signs out, then clears all storage, caches, files and notifications on this device and restarts the app as if freshly installed. Permissions stay granted: reset them from the system settings row."
					confirmLabel="Reset"
					variant="destructive"
					onConfirm={() => {
						setConfirmResetVisible(false);
						void resetDevice(() => signOut());
					}}
					onCancel={() => setConfirmResetVisible(false)}
				/>
			)}
		</>
	);
};

export default ProfileView;

const styles = StyleSheet.create({
	container: { flex: 1 },
	// On a wide browser window the list stays a centered column rather than
	// stretching edge to edge; on phones the max width never applies.
	content: {
		paddingHorizontal: 16,
		gap: 24,
		width: "100%",
		maxWidth: 720,
		alignSelf: "center",
	},
	stackLayout: { gap: 24 },
	// Full width: the anchored adaptive banner is sized to the screen, so it
	// cancels the list's side padding rather than being squeezed by it.
	ad: { marginHorizontal: -16 },
	centered: { flex: 1, alignItems: "center", justifyContent: "center" },

	// Sections
	section: { gap: 4 },
	sectionTitle: {
		fontSize: 12,
		fontWeight: "600",
		textTransform: "uppercase",
		letterSpacing: 0.8,
		paddingHorizontal: 12,
	},
	card: { width: "100%" },

	// Rows
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 10,
		paddingHorizontal: 12,
		borderRadius: 10,
		minHeight: 52,
	},
	iconChip: {
		width: 32,
		height: 32,
		borderRadius: 9,
		alignItems: "center",
		justifyContent: "center",
	},
	label: { flex: 1, fontSize: 15, fontWeight: "500" },
	rightRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		flexShrink: 0,
		maxWidth: "55%",
	},
	rowValue: { fontSize: 14, fontWeight: "600" },
	nameInput: {
		fontSize: 14,
		fontWeight: "600",
		borderBottomWidth: 1.5,
		minWidth: 120,
		paddingVertical: 2,
	},

	// Badges
	badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
	badgeText: { fontSize: 12, fontWeight: "600" },
	dot: { width: 8, height: 8, borderRadius: 4 },

	// Signed out
	signedOutCard: {
		alignItems: "center",
		gap: 12,
		padding: 24,
		borderRadius: 16,
		borderWidth: 1,
	},
	signedOutIcon: {
		width: 56,
		height: 56,
		borderRadius: 28,
		alignItems: "center",
		justifyContent: "center",
	},
	signedOutTitle: { fontWeight: "700" },
	signedOutDescription: { fontSize: 13, textAlign: "center", lineHeight: 19 },
});
