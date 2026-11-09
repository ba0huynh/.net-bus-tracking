import * as Clipboard from "expo-clipboard";
import { useFocusEffect } from "expo-router";
import { Copy, Info, TriangleAlert, Wallet } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
	AppState,
	Image,
	RefreshControl,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import DesktopBackBar from "@/components/desktop-back-bar";
import LoginPromptScreen from "@/components/screens/LoginPrompt";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import API_ROUTES from "@/constants/route";
import { useAuth } from "@/features/auth/hooks/auth.context";
import {
	creditTopupContent,
	isCreditTopupPlatform,
	useCreditTopupStore,
} from "@/features/credit-topup/credit-topup.store";
import {
	formatVnd,
	parseAmountInput,
	vietQrUrl,
} from "@/features/shift-payment/vietqr";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import api from "@/utils/api";

/** One tap each. Integer VND — the QR takes the figure as is. */
const QUICK_AMOUNTS = [50_000, 100_000, 200_000, 500_000];

/**
 * Top up credits by bank transfer.
 *
 * Shows a VietQR code for the account the SePay webhook listens on, with the
 * user's id in the transfer content. There is nothing to submit here: the
 * webhook credits the account when the money lands, and this screen only
 * re-reads the balance — on focus, on pull-to-refresh, and when the user comes
 * back from their banking app.
 */
export default function CreditTopupView() {
	const { t } = useTranslate("view:creditTopup.");
	const { colors, isDark } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const {
		state: { auth },
		patchUser,
	} = useAuth();
	const creditTopup = useCreditTopupStore((state) => state.creditTopup);

	const [amount, setAmount] = useState(0);
	const [refreshing, setRefreshing] = useState(false);

	const token = auth?.session.token;
	// Held in a ref: `patchUser` is a new function on every render, and as a
	// dependency it would re-run the focus refresh after each balance update,
	// which updates the balance again.
	const patchUserRef = useRef(patchUser);
	patchUserRef.current = patchUser;

	/** Reads the balance off the session; the webhook may have just raised it. */
	const refreshBalance = useCallback(async () => {
		if (!token) return;
		try {
			const session = await api.fetchJson<{ user: { credits: number } } | null>(
				API_ROUTES.auth.session,
				{ method: "GET", token, silentMessage: true },
			);
			if (session?.user)
				patchUserRef.current({ credits: session.user.credits });
		} catch {
			// The balance shown stays as it was; a pull tries again.
		}
	}, [token]);

	useFocusEffect(
		useCallback(() => {
			refreshBalance();
		}, [refreshBalance]),
	);

	// Coming back from the banking app is exactly when the balance may have
	// changed, and the screen does not lose focus while the app is backgrounded.
	useEffect(() => {
		const sub = AppState.addEventListener("change", (state) => {
			if (state === "active") refreshBalance();
		});
		return () => sub.remove();
	}, [refreshBalance]);

	const handleRefresh = async () => {
		setRefreshing(true);
		await refreshBalance();
		setRefreshing(false);
	};

	const copy = async (value: string) => {
		await Clipboard.setStringAsync(value);
		Toast.show({ type: "success", text1: t("copied"), text2: value });
	};

	if (!auth) return <LoginPromptScreen />;

	// Reached by a deep link on iOS, before top-up is set up on the server, or
	// against a server too old to hand out top-up codes.
	const topupCode = auth.user.topupCode;
	if (!isCreditTopupPlatform || !creditTopup || topupCode == null) {
		return (
			<>
				<DesktopBackBar />
				<View style={[styles.centered, { paddingTop: insets.top }]}>
					<Wallet size={32} color={colors.textMuted} />
					<Text variant="muted" style={styles.unavailable}>
						{t("unavailable")}
					</Text>
				</View>
			</>
		);
	}

	const content = creditTopupContent(creditTopup.contentPrefix, topupCode);
	const qrUrl = vietQrUrl({
		bin: creditTopup.bank.bin,
		accountNumber: creditTopup.accountNumber,
		amount,
		accountName: creditTopup.accountName,
		addInfo: content,
	});
	const card = [
		styles.card,
		{ backgroundColor: colors.surface, borderColor: colors.border },
	];

	return (
		<>
			<DesktopBackBar />
			<ScrollView
				style={{ flex: 1, backgroundColor: colors.background }}
				contentContainerStyle={[
					styles.content,
					{
						// iOS gets the stack header; elsewhere the screen clears the status bar.
						paddingTop: 16 + (isIOS ? 0 : insets.top),
						paddingBottom: insets.bottom + 32,
					},
				]}
				keyboardShouldPersistTaps="handled"
				refreshControl={
					<RefreshControl
						refreshing={refreshing}
						onRefresh={handleRefresh}
						colors={[colors.primary]}
						tintColor={colors.primary}
					/>
				}
			>
				<Text variant="heading" style={styles.title}>
					{t("title")}
				</Text>

				{/* Balance */}
				<View
					surface="transparent"
					style={[
						styles.balance,
						{
							backgroundColor: isDark
								? colors.primary + "20"
								: colors.primarySubtle,
						},
					]}
				>
					<Wallet size={22} color={colors.primary} />
					<View surface="transparent" style={styles.flex}>
						<Text variant="muted" style={styles.small}>
							{t("balance")}
						</Text>
						<Text variant="subheading" style={styles.balanceValue}>
							{t("credits", {
								amount: Math.round(auth.user.credits).toLocaleString("vi-VN"),
							})}
						</Text>
					</View>
				</View>

				{/* Amount */}
				<View surface="transparent" style={styles.section}>
					<Input
						label={t("amountLabel")}
						placeholder={t("amountPlaceholder")}
						keyboardType="number-pad"
						suffix="đ"
						value={amount > 0 ? amount.toLocaleString("vi-VN") : ""}
						onChangeText={(text) => setAmount(parseAmountInput(text))}
					/>
					<View surface="transparent" style={styles.chips}>
						{QUICK_AMOUNTS.map((value) => {
							const active = value === amount;
							return (
								<TouchableOpacity
									key={value}
									onPress={() => setAmount(value)}
									style={[
										styles.chip,
										{
											borderColor: active ? colors.primary : colors.border,
											backgroundColor: active
												? colors.primary + "1A"
												: "transparent",
										},
									]}
								>
									<Text
										style={[
											styles.chipText,
											{ color: active ? colors.primary : colors.text },
										]}
									>
										{formatVnd(value)}
									</Text>
								</TouchableOpacity>
							);
						})}
					</View>
					<Text variant="muted" style={styles.small}>
						{t("amountHint")}
					</Text>
				</View>

				{/* QR */}
				<View surface="transparent" style={[card, styles.qrCard]}>
					<Text variant="muted" style={styles.small}>
						{t("scanHint")}
					</Text>
					<View surface="transparent" style={styles.qrFrame}>
						<Image
							// Keyed on the URL so a changed amount never shows the old code
							// while the new one loads — scanning that would transfer the
							// wrong figure.
							key={qrUrl}
							source={{ uri: qrUrl }}
							style={styles.qrImage}
							resizeMode="contain"
						/>
					</View>
				</View>

				{/* Details, for typing the transfer in by hand */}
				<View surface="transparent" style={card}>
					<Row
						label={t("bank")}
						value={`${creditTopup.bank.shortName} — ${creditTopup.bank.name}`}
						leading={
							<Image
								source={{ uri: creditTopup.bank.logo }}
								style={styles.bankLogo}
								resizeMode="contain"
							/>
						}
					/>
					<Row
						label={t("accountNumber")}
						value={creditTopup.accountNumber}
						onCopy={() => copy(creditTopup.accountNumber)}
					/>
					{creditTopup.accountName && (
						<Row label={t("accountName")} value={creditTopup.accountName} />
					)}
					<Row
						label={t("content")}
						value={content}
						onCopy={() => copy(content)}
						highlight
					/>
				</View>

				<View
					surface="transparent"
					style={[styles.note, { backgroundColor: colors.warning + "1A" }]}
				>
					<TriangleAlert size={16} color={colors.warning} />
					<Text style={[styles.noteText, { color: colors.text }]}>
						{t("contentWarning")}
					</Text>
				</View>
				<View surface="transparent" style={styles.note}>
					<Info size={16} color={colors.textMuted} />
					<Text variant="muted" style={styles.noteText}>
						{t("autoCredit")}
					</Text>
				</View>
			</ScrollView>
		</>
	);
}

function Row({
	label,
	value,
	leading,
	onCopy,
	highlight,
}: {
	label: string;
	value: string;
	leading?: React.ReactNode;
	onCopy?: () => void;
	highlight?: boolean;
}) {
	const { colors } = useTheme();
	return (
		<View surface="transparent" style={styles.row}>
			{leading}
			<View surface="transparent" style={styles.flex}>
				<Text variant="muted" style={styles.small}>
					{label}
				</Text>
				<Text
					selectable
					style={[
						styles.rowValue,
						{ color: highlight ? colors.primary : colors.text },
					]}
				>
					{value}
				</Text>
			</View>
			{onCopy && (
				<TouchableOpacity
					onPress={onCopy}
					hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
					accessibilityRole="button"
					accessibilityLabel={label}
				>
					<Copy size={18} color={colors.primary} />
				</TouchableOpacity>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	flex: { flex: 1 },
	content: { paddingHorizontal: 16, gap: 16 },
	centered: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 12,
		padding: 24,
	},
	unavailable: { textAlign: "center" },
	title: { fontSize: 22 },
	small: { fontSize: 13 },

	balance: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		padding: 16,
		borderRadius: 16,
	},
	balanceValue: { fontSize: 20, marginTop: 2 },

	section: { gap: 10 },
	chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
	chip: {
		paddingHorizontal: 14,
		paddingVertical: 8,
		borderRadius: 999,
		borderWidth: 1,
	},
	chipText: { fontSize: 14, fontWeight: "600" },

	card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 14 },
	qrCard: { alignItems: "center" },
	qrFrame: { borderRadius: 12, overflow: "hidden", backgroundColor: "#fff" },
	qrImage: { width: 260, height: 300 },

	row: { flexDirection: "row", alignItems: "center", gap: 12 },
	rowValue: { fontSize: 15, fontWeight: "600", marginTop: 2 },
	bankLogo: {
		width: 44,
		height: 28,
		borderRadius: 4,
		backgroundColor: "#fff",
	},

	note: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 8,
		padding: 12,
		borderRadius: 12,
	},
	noteText: { flex: 1, fontSize: 13, lineHeight: 19 },
});
