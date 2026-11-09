import { ExternalLink, ShieldAlert } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	type LayoutChangeEvent,
	type NativeScrollEvent,
	type NativeSyntheticEvent,
	Pressable,
	ScrollView,
	StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { openLink } from "@/common/functions/text-links";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkBox";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import {
	OPERATING_RULES_URL,
	POLICIES_URL,
	TERMS_OF_SERVICE_URL,
} from "@/constants/policy-links";
import useAuthStore from "@/features/auth/hooks/auth.store";
import { useTheme } from "@/hooks/contexts/theme.context";
import SellerTermsApi from "./seller-terms.api";
import { useSellerTermsStore } from "./seller-terms.store";

/** Prohibited behaviours, in the order shown. Keys under `sellerTerms.prohibited`. */
const PROHIBITED = [
	"fees",
	"misleading",
	"impersonation",
	"illegalWork",
	"labourLaw",
	"unpaidWages",
	"harassment",
	"offPlatform",
	"personalData",
] as const;

/** What happens on a breach. Keys under `sellerTerms.consequences`. */
const CONSEQUENCES = [
	"screening",
	"hiding",
	"restriction",
	"authorities",
] as const;

const POLICY_LINKS = [
	{ key: "policies", url: POLICIES_URL },
	{ key: "operatingRules", url: OPERATING_RULES_URL },
	{ key: "terms", url: TERMS_OF_SERVICE_URL },
] as const;

/**
 * How close to the bottom counts as "read to the end", in px. A little slack
 * so rounding on high-density screens cannot keep the box locked.
 */
const END_SLACK = 24;

/**
 * "Cam kết của người đăng tin": the seller warning an employer must read in
 * full and accept before their first job is created.
 *
 * Read guarantee:
 * - the confirm checkbox stays disabled until the list has been scrolled to
 *   its end (or the whole text fits on screen without scrolling);
 * - "Đồng ý và tiếp tục" stays disabled until the box is ticked;
 * - accepting saves it on the server (`POST /users/me/seller-terms`) and on
 *   the cached user, then the action that opened it goes on;
 * - "Để sau" (or the Android back button) closes it and drops the action.
 *
 * Mounted once in the root layout; opened through `ensureSellerTerms()`.
 * Full-screen, and never opened over another Modal (iOS drops it) — see
 * `OPEN_DELAY_MS` in the store.
 */
export default function SellerTermsModal() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const visible = useSellerTermsStore((s) => s.visible);
	const finish = useSellerTermsStore((s) => s.finish);

	const [reachedEnd, setReachedEnd] = useState(false);
	const [checked, setChecked] = useState(false);
	const [saving, setSaving] = useState(false);
	const viewportHeight = useRef(0);
	const contentHeight = useRef(0);

	// Every opening starts unread and unticked. Reset on close rather than on
	// open: on open it could land after the layout check below and lock a
	// text that fits on screen for good.
	useEffect(() => {
		if (visible) return;
		setReachedEnd(false);
		setChecked(false);
		setSaving(false);
		viewportHeight.current = 0;
		contentHeight.current = 0;
	}, [visible]);

	/** Text short enough to fit counts as read: there is nothing to scroll. */
	function checkFits() {
		if (
			viewportHeight.current > 0 &&
			contentHeight.current > 0 &&
			contentHeight.current <= viewportHeight.current + END_SLACK
		)
			setReachedEnd(true);
	}

	function handleScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
		if (reachedEnd) return;
		const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
		// Once reached it stays reached: scrolling back up does not lock the box.
		if (
			layoutMeasurement.height + contentOffset.y >=
			contentSize.height - END_SLACK
		)
			setReachedEnd(true);
	}

	async function handleAccept() {
		if (!checked || saving) return;
		setSaving(true);
		try {
			const acceptedAt = await SellerTermsApi.accept();
			// The auth context's user (what screens read), and the store's copy
			// at once — the context only mirrors into the store on its next
			// render, and the action that waits on this reads the store.
			useAuthStore
				.getState()
				.patchUser?.({ sellerTermsAcceptedAt: acceptedAt });
			useAuthStore.setState((s) =>
				s.auth
					? {
							auth: {
								...s.auth,
								user: { ...s.auth.user, sellerTermsAcceptedAt: acceptedAt },
							},
						}
					: s,
			);
			finish(true);
		} catch {
			Toast.show({ type: "error", text1: t("sellerTerms.acceptFailed") });
		} finally {
			setSaving(false);
		}
	}

	return (
		<ModalUI
			visible={visible}
			onVisibleChange={(open) => {
				if (!open && !saving) finish(false);
			}}
			mode="fullscreen"
		>
			<View surface="background" style={styles.root}>
				<View surface="transparent" style={styles.column}>
					<View
						surface="transparent"
						style={[styles.header, { borderBottomColor: colors.border }]}
					>
						<View
							surface="transparent"
							style={[
								styles.headerIcon,
								{ backgroundColor: colors.warning + "22" },
							]}
						>
							<ShieldAlert size={22} color={colors.warning} />
						</View>
						<Text variant="heading" style={styles.title}>
							{t("sellerTerms.title")}
						</Text>
					</View>

					<ScrollView
						style={styles.scroll}
						contentContainerStyle={styles.scrollContent}
						onScroll={handleScroll}
						scrollEventThrottle={64}
						onLayout={(e: LayoutChangeEvent) => {
							viewportHeight.current = e.nativeEvent.layout.height;
							checkFits();
						}}
						onContentSizeChange={(_w, h) => {
							contentHeight.current = h;
							checkFits();
						}}
					>
						<Text style={styles.paragraph}>{t("sellerTerms.intro")}</Text>

						<Text variant="subheading" style={styles.sectionTitle}>
							{t("sellerTerms.prohibitedTitle")}
						</Text>
						{PROHIBITED.map((key, i) => (
							<View surface="transparent" key={key} style={styles.item}>
								<Text style={[styles.itemNumber, { color: colors.danger }]}>
									{i + 1}.
								</Text>
								<Text style={styles.itemText}>
									{t(`sellerTerms.prohibited.${key}`)}
								</Text>
							</View>
						))}

						<Text variant="subheading" style={styles.sectionTitle}>
							{t("sellerTerms.consequencesTitle")}
						</Text>
						{CONSEQUENCES.map((key) => (
							<View surface="transparent" key={key} style={styles.item}>
								<Text style={[styles.itemNumber, { color: colors.warning }]}>
									•
								</Text>
								<Text style={styles.itemText}>
									{t(`sellerTerms.consequences.${key}`)}
								</Text>
							</View>
						))}

						<Text variant="subheading" style={styles.sectionTitle}>
							{t("sellerTerms.policiesTitle")}
						</Text>
						{POLICY_LINKS.map((link) => (
							<Pressable
								key={link.key}
								onPress={() => openLink(link.url)}
								accessibilityRole="link"
								style={styles.link}
							>
								<ExternalLink size={16} color={colors.primary} />
								<Text style={[styles.linkText, { color: colors.primary }]}>
									{t(`sellerTerms.links.${link.key}`)}
								</Text>
							</Pressable>
						))}

						<Text variant="muted" style={styles.endNote}>
							{t("sellerTerms.endNote")}
						</Text>
					</ScrollView>

					<View
						surface="transparent"
						style={[
							styles.footer,
							{
								borderTopColor: colors.border,
								paddingBottom: 16 + insets.bottom,
							},
						]}
					>
						{!reachedEnd && (
							<Text variant="caption" style={styles.scrollHint}>
								{t("sellerTerms.scrollHint")}
							</Text>
						)}
						<Pressable
							style={[styles.confirmRow, !reachedEnd && styles.dimmed]}
							disabled={!reachedEnd || saving}
							onPress={() => setChecked((c) => !c)}
							accessibilityRole="checkbox"
							accessibilityState={{ checked, disabled: !reachedEnd }}
						>
							<Checkbox
								checked={checked}
								disabled={!reachedEnd || saving}
								onCheckedChange={setChecked}
								style={styles.checkbox}
							/>
							<Text style={styles.confirmText}>{t("sellerTerms.confirm")}</Text>
						</Pressable>
						<View surface="transparent" style={styles.buttons}>
							<Button
								variant="outline"
								label={t("sellerTerms.later")}
								onPress={() => finish(false)}
								disabled={saving}
								style={styles.button}
							/>
							<Button
								label={t("sellerTerms.accept")}
								onPress={handleAccept}
								disabled={!checked}
								loading={saving}
								style={styles.button}
							/>
						</View>
					</View>
				</View>
			</View>
		</ModalUI>
	);
}

const styles = StyleSheet.create({
	root: { flex: 1, alignItems: "center" },
	// A readable column on a wide (desktop web) window.
	column: { flex: 1, width: "100%", maxWidth: 640 },
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingHorizontal: 20,
		paddingVertical: 16,
		borderBottomWidth: 1,
	},
	headerIcon: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
	},
	title: { flex: 1, fontSize: 20, fontWeight: "700" },
	scroll: { flex: 1 },
	scrollContent: { paddingHorizontal: 20, paddingVertical: 16, gap: 8 },
	paragraph: { fontSize: 15, lineHeight: 22 },
	sectionTitle: { marginTop: 12, fontSize: 16, fontWeight: "700" },
	item: { flexDirection: "row", gap: 8 },
	itemNumber: { width: 20, fontSize: 15, lineHeight: 22, fontWeight: "700" },
	itemText: { flex: 1, fontSize: 15, lineHeight: 22 },
	link: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingVertical: 6,
	},
	linkText: {
		fontSize: 15,
		fontWeight: "600",
		textDecorationLine: "underline",
	},
	endNote: { marginTop: 16, fontSize: 13, lineHeight: 19 },
	footer: {
		borderTopWidth: 1,
		paddingHorizontal: 20,
		paddingTop: 12,
		gap: 12,
	},
	scrollHint: { textAlign: "center" },
	confirmRow: { flexDirection: "row", alignItems: "center", gap: 12 },
	dimmed: { opacity: 0.5 },
	checkbox: { width: 22, height: 22, borderRadius: 4 },
	confirmText: { flex: 1, fontSize: 15, fontWeight: "600" },
	buttons: { flexDirection: "row", gap: 12 },
	button: { flex: 1 },
});
