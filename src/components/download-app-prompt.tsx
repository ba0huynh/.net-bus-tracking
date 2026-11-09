import { Ionicons } from "@expo/vector-icons";
// expo-image directly: the app's Image wrapper takes URL strings, not a
// bundled asset.
import { Image } from "expo-image";
import {
	BellRing,
	CalendarClock,
	type LucideIcon,
	MapPinned,
	PhoneCall,
	X,
	Zap,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
	Linking,
	Modal,
	Pressable,
	ScrollView,
	StyleSheet,
} from "react-native";
import { shadow } from "@/common/styles/shadow";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAppLinksStore } from "@/features/init/app-links.store";
import { useDownloadPromptStore } from "@/features/init/download-prompt.store";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

/** When the page started loading — the delay counts from here, not from init. */
const LOADED_AT = Date.now();

const STORAGE_KEY = "jobfling:download-prompt";
/** "Later" asks again in a few days; opening a store page stops asking for a month. */
const SNOOZE_MS = { later: 3 * 86_400_000, store: 30 * 86_400_000 } as const;

/**
 * localStorage, guarded: it throws in some private windows and with site data
 * blocked. A failure only means the prompt may show again — never a crash.
 */
const snoozedUntil = () => {
	try {
		return Number(globalThis.localStorage?.getItem(STORAGE_KEY) ?? 0);
	} catch {
		return 0;
	}
};
const snooze = (ms: number) => {
	try {
		globalThis.localStorage?.setItem(STORAGE_KEY, String(Date.now() + ms));
	} catch {
		// Nothing to do; the worst case is being asked again next visit.
	}
};

type Device = "ios" | "android" | "desktop";
const detectDevice = (): Device => {
	const ua = globalThis.navigator?.userAgent ?? "";
	// iPadOS reports itself as a Mac; the touch points give it away.
	const isIPad =
		/Macintosh/.test(ua) && (globalThis.navigator?.maxTouchPoints ?? 0) > 1;
	if (/iPhone|iPad|iPod/.test(ua) || isIPad) return "ios";
	if (/Android/.test(ua)) return "android";
	return "desktop";
};

const BENEFITS: { key: string; icon: LucideIcon }[] = [
	{ key: "notifications", icon: BellRing },
	{ key: "calls", icon: PhoneCall },
	{ key: "reminders", icon: CalendarClock },
	{ key: "map", icon: MapPinned },
	{ key: "faster", icon: Zap },
];

/**
 * The web build's invitation to install the mobile app.
 *
 * Shown once per visit after the delay set in the business settings
 * (`web_app_download_prompt_delay`), and then not again for a while — three
 * days after "later", a month after heading to a store. Web only: the caller
 * mounts it behind `Platform.OS === "web"`.
 */
export default function DownloadAppPrompt() {
	const { t, currentLanguage } = useTranslate("view:downloadPrompt.");
	const { colors, isDark } = useTheme();
	const config = useAppLinksStore((s) => s.downloadPrompt);
	const isRequested = useDownloadPromptStore((s) => s.isRequested);
	const closeRequest = useDownloadPromptStore((s) => s.close);
	const [visible, setVisible] = useState(false);
	const [device] = useState(detectDevice);

	useEffect(() => {
		if (!config || snoozedUntil() > Date.now()) return;
		const wait = Math.max(
			0,
			config.delaySeconds * 1000 - (Date.now() - LOADED_AT),
		);
		const timer = setTimeout(() => setVisible(true), wait);
		return () => clearTimeout(timer);
	}, [config]);

	if (!config) return null;

	const close = () => {
		// Asked for by hand: leave the snooze as it was — the person went looking
		// for this, which says nothing about wanting the automatic one sooner.
		if (!isRequested) snooze(SNOOZE_MS.later);
		setVisible(false);
		closeRequest();
	};
	const openStore = (store: "ios" | "android") => {
		snooze(SNOOZE_MS.store);
		setVisible(false);
		closeRequest();
		// The store links end in their language parameter, waiting for a value.
		Linking.openURL(config[store] + currentLanguage).catch(() => {});
	};

	// The phone's own store first; a desktop gets both, side by side.
	const stores: ("ios" | "android")[] =
		device === "android" ? ["android", "ios"] : ["ios", "android"];
	const primary = device === "desktop" ? null : stores[0];

	const accentSoft = isDark ? colors.primary + "26" : colors.primary + "14";

	return (
		<Modal
			visible={visible || isRequested}
			transparent
			animationType="fade"
			onRequestClose={close}
		>
			<Pressable style={styles.backdrop} onPress={close}>
				{/* Swallows taps so pressing inside the card does not close it. */}
				<Pressable
					style={[styles.card, { backgroundColor: colors.background }]}
					onPress={() => {}}
				>
					<ScrollView
						bounces={false}
						contentContainerStyle={styles.scroll}
						showsVerticalScrollIndicator={false}
					>
						{/* Header */}
						<View
							surface="transparent"
							style={[styles.header, { backgroundColor: colors.primary }]}
						>
							<View surface="transparent" style={[styles.blob, styles.blobA]} />
							<View surface="transparent" style={[styles.blob, styles.blobB]} />
							<Pressable
								onPress={close}
								style={styles.closeButton}
								accessibilityRole="button"
								accessibilityLabel={t("later")}
								hitSlop={8}
							>
								<X size={18} color="#fff" />
							</Pressable>
							<View surface="transparent" style={styles.iconFrame}>
								<Image
									source={require("@/../assets/icons/icon.png")}
									style={styles.appIcon}
									contentFit="contain"
								/>
							</View>
							<Text style={styles.title}>{t("title")}</Text>
							<Text style={styles.subtitle}>{t("subtitle")}</Text>
						</View>

						{/* Benefits */}
						<View surface="transparent" style={styles.benefits}>
							{BENEFITS.map(({ key, icon: Icon }) => (
								<View key={key} surface="transparent" style={styles.benefit}>
									<View
										surface="transparent"
										style={[
											styles.benefitIcon,
											{ backgroundColor: accentSoft },
										]}
									>
										<Icon size={18} color={colors.primary} />
									</View>
									<View surface="transparent" style={styles.benefitText}>
										<Text style={[styles.benefitTitle, { color: colors.text }]}>
											{t(`benefits.${key}.title`)}
										</Text>
										<Text variant="muted" style={styles.benefitBody}>
											{t(`benefits.${key}.body`)}
										</Text>
									</View>
								</View>
							))}
						</View>

						{/* Actions */}
						<View surface="transparent" style={styles.actions}>
							<View
								surface="transparent"
								style={[styles.storeRow, primary && styles.storeColumn]}
							>
								{stores.map((store) => {
									const isPrimary = !primary || store === primary;
									return (
										<Pressable
											key={store}
											onPress={() => openStore(store)}
											style={({ pressed }) => [
												styles.storeButton,
												isPrimary
													? { backgroundColor: isDark ? "#fff" : "#111827" }
													: {
															backgroundColor: "transparent",
															borderWidth: 1,
															borderColor: colors.border,
														},
												!primary && styles.storeButtonFlex,
												pressed && styles.pressed,
											]}
										>
											<Ionicons
												name={
													store === "ios"
														? "logo-apple"
														: "logo-google-playstore"
												}
												size={20}
												color={
													isPrimary
														? isDark
															? "#111827"
															: "#fff"
														: colors.text
												}
											/>
											<View surface="transparent">
												<Text
													style={[
														styles.storeCaption,
														{
															color: isPrimary
																? isDark
																	? "#4b5563"
																	: "#d1d5db"
																: colors.textMuted,
														},
													]}
												>
													{t(
														store === "ios"
															? "appStoreCaption"
															: "playStoreCaption",
													)}
												</Text>
												<Text
													style={[
														styles.storeName,
														{
															color: isPrimary
																? isDark
																	? "#111827"
																	: "#fff"
																: colors.text,
														},
													]}
												>
													{store === "ios" ? "App Store" : "Google Play"}
												</Text>
											</View>
										</Pressable>
									);
								})}
							</View>

							<Pressable onPress={close} style={styles.laterButton} hitSlop={6}>
								<Text variant="muted" style={styles.laterText}>
									{t("continueOnWeb")}
								</Text>
							</Pressable>
						</View>
					</ScrollView>
				</Pressable>
			</Pressable>
		</Modal>
	);
}

const styles = StyleSheet.create({
	backdrop: {
		flex: 1,
		backgroundColor: "rgba(10, 14, 23, 0.55)",
		alignItems: "center",
		justifyContent: "center",
		padding: 16,
	},
	card: {
		width: "100%",
		maxWidth: 420,
		maxHeight: "92%",
		borderRadius: 24,
		overflow: "hidden",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 20,
			opacity: 0.25,
			blur: 40,
			elevation: 24,
		}),
	},
	scroll: { flexGrow: 1 },
	header: {
		alignItems: "center",
		paddingTop: 32,
		paddingBottom: 28,
		paddingHorizontal: 24,
		overflow: "hidden",
	},
	// Soft light shapes behind the header — depth without a gradient library.
	blob: {
		position: "absolute",
		borderRadius: 999,
		backgroundColor: "rgba(255,255,255,0.12)",
	},
	blobA: { width: 220, height: 220, top: -110, right: -60 },
	blobB: { width: 160, height: 160, bottom: -90, left: -50 },
	closeButton: {
		position: "absolute",
		top: 14,
		right: 14,
		width: 32,
		height: 32,
		borderRadius: 16,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "rgba(255,255,255,0.18)",
	},
	iconFrame: {
		width: 72,
		height: 72,
		borderRadius: 20,
		backgroundColor: "#fff",
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 16,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 6,
			opacity: 0.18,
			blur: 12,
			elevation: 6,
		}),
	},
	appIcon: { width: 48, height: 48 },
	title: {
		color: "#fff",
		fontSize: 22,
		fontWeight: "800",
		textAlign: "center",
		letterSpacing: -0.3,
	},
	subtitle: {
		color: "rgba(255,255,255,0.85)",
		fontSize: 14,
		lineHeight: 20,
		textAlign: "center",
		marginTop: 6,
		maxWidth: 320,
	},
	benefits: { paddingHorizontal: 22, paddingTop: 22, gap: 16 },
	benefit: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
	benefitIcon: {
		width: 38,
		height: 38,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
	},
	benefitText: { flex: 1, gap: 2 },
	benefitTitle: { fontSize: 15, fontWeight: "700" },
	benefitBody: { fontSize: 13, lineHeight: 18 },
	actions: { padding: 22, paddingTop: 24, gap: 12 },
	storeRow: { flexDirection: "row", gap: 10 },
	storeColumn: { flexDirection: "column" },
	storeButton: {
		height: 52,
		borderRadius: 14,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 10,
		paddingHorizontal: 16,
	},
	storeButtonFlex: { flex: 1 },
	storeCaption: { fontSize: 10, fontWeight: "600", letterSpacing: 0.3 },
	storeName: { fontSize: 16, fontWeight: "700", marginTop: -1 },
	pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
	laterButton: {
		alignSelf: "center",
		paddingVertical: 6,
		paddingHorizontal: 12,
	},
	laterText: { fontSize: 14, fontWeight: "600" },
});
