import * as Clipboard from "expo-clipboard";
import { router, useFocusEffect } from "expo-router";
import { Copy, Globe, IdCard, QrCode, Timer } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Linking,
	ScrollView,
	StyleSheet,
	TextInput,
	TouchableOpacity,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import Toast from "react-native-toast-message";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkBox";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import VerificationApi, {
	verificationCodeUrl,
	verificationPageUrl,
} from "@/features/verification/verification.api";
import { useTheme } from "@/hooks/contexts/theme.context";

/** mm:ss remaining on the code. */
const formatRemaining = (seconds: number) => {
	const mins = Math.floor(seconds / 60);
	const secs = seconds % 60;
	return `${mins}:${secs.toString().padStart(2, "0")}`;
};

/** The server's bounds and default for how long a code lives, in minutes. */
const DEFAULT_MINUTES = 5;
const MIN_MINUTES = 1;
const MAX_MINUTES = 60;

/**
 * Shows a short code for someone standing in front of the user to type into
 * the public site — or scan as a QR code, or open as a link — and see who this
 * account belongs to.
 *
 * Minting more is free and unlimited, so an expiry is a "get another" button
 * rather than a failure. Sharing the ID card and the lifetime are chosen per
 * code: changing either mints a new one, so a code already handed out never
 * starts showing more, or living longer, than it did.
 */
const VerificationCodeModal = ({
	visible,
	onVisibleChange,
}: {
	visible: boolean;
	onVisibleChange: (visible: boolean) => void;
}) => {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const pageLabel = verificationPageUrl().replace(/^https?:\/\//, "");

	const [code, setCode] = useState<string | null>(null);
	const [expiresAt, setExpiresAt] = useState<number | null>(null);
	const [now, setNow] = useState(() => Date.now());
	const [includeIdCard, setIncludeIdCard] = useState(false);
	const [minutes, setMinutes] = useState(DEFAULT_MINUTES);
	/** What is in the minutes box while it is being edited. */
	const [minutesDraft, setMinutesDraft] = useState(String(DEFAULT_MINUTES));
	const [showQr, setShowQr] = useState(false);
	// True from the start: the parent mounts this only when it opens, so the
	// first render is always mid-fetch.
	const [isLoading, setIsLoading] = useState(true);
	const [hasFailed, setHasFailed] = useState(false);

	const secondsLeft =
		expiresAt === null ? 0 : Math.max(0, Math.ceil((expiresAt - now) / 1000));
	const isExpired = !!code && secondsLeft === 0;
	const link = code ? verificationCodeUrl(code) : null;

	// No synchronous setState here — it runs from an effect on mount, and the
	// flags are already correct for that. `refresh` owns them for the controls.
	const load = async (withIdCard: boolean, lifetime: number) => {
		try {
			const res = await VerificationApi.requestCode({
				includeIdCard: withIdCard,
				expiresInMinutes: lifetime,
			});
			if (!res?.code) {
				setHasFailed(true);
				return;
			}
			setCode(res.code);
			setExpiresAt(Date.now() + (res.expiresInMinutes ?? lifetime) * 60_000);
			setNow(Date.now());
		} catch {
			setHasFailed(true);
		} finally {
			setIsLoading(false);
		}
	};

	/** From the buttons, the checkbox and the minutes box — event handlers. */
	const refresh = (withIdCard = includeIdCard, lifetime = minutes) => {
		setIsLoading(true);
		setHasFailed(false);
		// The old code is gone the moment a choice changes: nothing on screen
		// should still show a code that shares something else or lives longer.
		setCode(null);
		return load(withIdCard, lifetime);
	};

	const toggleIdCard = (next: boolean) => {
		if (isLoading) return;
		setIncludeIdCard(next);
		refresh(next, minutes);
	};

	/** Applied when the box is left or submitted, not on every keystroke. */
	const applyMinutes = () => {
		const parsed = parseInt(minutesDraft, 10);
		const next = Number.isFinite(parsed)
			? Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, parsed))
			: minutes;
		setMinutesDraft(String(next));
		if (next === minutes) return;
		setMinutes(next);
		refresh(includeIdCard, next);
	};

	const copyLink = async () => {
		if (!link) return;
		await Clipboard.setStringAsync(link);
		Toast.show({
			type: "success",
			text1: t("verification.code.linkCopied"),
			text2: link,
		});
	};

	// Fetched on mount rather than held: the parent unmounts this on close, so a
	// stale code from a previous open can never be on screen — and the choices
	// are back to their defaults every time it opens.
	//
	// useFocusEffect rather than useEffect: the lint rule follows the call into
	// `load` and objects to the setState inside, even though every one of them
	// is behind an await.
	useFocusEffect(
		useCallback(() => {
			(async () => {
				await load(false, DEFAULT_MINUTES);
			})();
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, []),
	);

	useEffect(() => {
		if (expiresAt === null) return;
		const id = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(id);
	}, [expiresAt]);

	return (
		<ModalUI visible={visible} onVisibleChange={onVisibleChange} mode="popup">
			<ScrollView
				style={styles.scroll}
				contentContainerStyle={styles.container}
				keyboardShouldPersistTaps="handled"
			>
				<Text variant="subheading" style={styles.title}>
					{t("verification.code.title")}
				</Text>
				<Text variant="muted" style={styles.description}>
					{t("verification.code.description")}
				</Text>

				{/* Where it goes, spelled out — "the website" alone left people guessing */}
				<TouchableOpacity
					onPress={() => Linking.openURL(link ?? verificationPageUrl())}
					activeOpacity={0.7}
					style={[styles.urlChip, { backgroundColor: colors.primarySubtle }]}
					accessibilityRole="link"
				>
					<Globe size={14} color={colors.primary} />
					<Text style={[styles.urlText, { color: colors.primary }]}>
						{pageLabel}
					</Text>
				</TouchableOpacity>

				{isLoading && !code ? (
					<ActivityIndicator
						size="large"
						color={colors.primary}
						style={styles.loader}
					/>
				) : hasFailed ? (
					<Text style={[styles.error, { color: colors.danger }]}>
						{t("verification.code.loadFailed")}
					</Text>
				) : (
					<>
						<View
							surface="transparent"
							style={[
								styles.codeBox,
								{
									backgroundColor: colors.primaryMuted,
									borderColor: includeIdCard ? colors.warning : colors.border,
									// Nothing about an expired code should still read as usable.
									opacity: isExpired ? 0.4 : 1,
								},
							]}
						>
							<Text style={[styles.code, { color: colors.text }]}>{code}</Text>
							{includeIdCard && (
								<View surface="transparent" style={styles.codeTag}>
									<IdCard size={13} color={colors.warning} />
									<Text style={[styles.codeTagText, { color: colors.warning }]}>
										{t("verification.code.includesIdCard")}
									</Text>
								</View>
							)}
						</View>

						<Text
							variant="muted"
							style={[styles.timer, isExpired && { color: colors.danger }]}
						>
							{isExpired
								? t("verification.code.expired")
								: t("verification.code.expiresIn", {
										time: formatRemaining(secondsLeft),
									})}
						</Text>

						{/* Two other ways to hand it over: a link, or a code to scan */}
						<View surface="transparent" style={styles.shareRow}>
							<TouchableOpacity
								onPress={copyLink}
								disabled={!link || isExpired}
								activeOpacity={0.7}
								style={[styles.shareButton, { borderColor: colors.border }]}
								accessibilityRole="button"
							>
								<Copy size={16} color={colors.primary} />
								<Text style={[styles.shareText, { color: colors.primary }]}>
									{t("verification.code.copyLink")}
								</Text>
							</TouchableOpacity>
							<TouchableOpacity
								onPress={() => setShowQr((v) => !v)}
								disabled={!link || isExpired}
								activeOpacity={0.7}
								style={[
									styles.shareButton,
									{ borderColor: showQr ? colors.primary : colors.border },
									showQr && { backgroundColor: colors.primarySubtle },
								]}
								accessibilityRole="button"
								accessibilityState={{ expanded: showQr }}
							>
								<QrCode size={16} color={colors.primary} />
								<Text style={[styles.shareText, { color: colors.primary }]}>
									{t(
										showQr
											? "verification.code.hideQr"
											: "verification.code.showQr",
									)}
								</Text>
							</TouchableOpacity>
						</View>

						{showQr && link && !isExpired && (
							<View
								surface="transparent"
								style={[styles.qrBox, { borderColor: colors.border }]}
							>
								{/* White behind the code on dark mode too: scanners need contrast */}
								<View surface="transparent" style={styles.qrPad}>
									<QRCode
										value={link}
										size={180}
										backgroundColor="#ffffff"
										color="#0d1b2a"
									/>
								</View>
								<Text variant="muted" style={styles.qrHint}>
									{t("verification.code.qrHint")}
								</Text>
							</View>
						)}
					</>
				)}

				{/* How long it lives — a new code when it changes */}
				<View
					surface="transparent"
					style={[styles.optionRow, { borderColor: colors.border }]}
				>
					<Timer size={20} color={colors.textMuted} style={styles.optionIcon} />
					<View surface="transparent" style={styles.optionText}>
						<Text style={styles.optionTitle} numberOfLines={1}>
							{t("verification.code.expiryLabel")}
						</Text>
						<Text variant="muted" style={styles.optionHint}>
							{t("verification.code.expiryHint", {
								min: MIN_MINUTES,
								max: MAX_MINUTES,
							})}
						</Text>
					</View>
					<View surface="transparent" style={styles.minutesWrap}>
						<TextInput
							value={minutesDraft}
							onChangeText={(v) =>
								setMinutesDraft(v.replace(/[^0-9]/g, "").slice(0, 2))
							}
							onBlur={applyMinutes}
							onSubmitEditing={applyMinutes}
							keyboardType="number-pad"
							returnKeyType="done"
							editable={!isLoading}
							selectTextOnFocus
							maxLength={2}
							style={[
								styles.minutesInput,
								{
									borderColor: colors.border,
									color: colors.text,
									backgroundColor: colors.background,
								},
							]}
							accessibilityLabel={t("verification.code.expiryLabel")}
						/>
						<Text variant="muted" style={styles.minutesUnit}>
							{t("verification.code.minutes")}
						</Text>
					</View>
				</View>

				{/* Off by default, and a new code either way */}
				<TouchableOpacity
					onPress={() => toggleIdCard(!includeIdCard)}
					activeOpacity={0.7}
					disabled={isLoading}
					style={[styles.optionRow, { borderColor: colors.border }]}
					accessibilityRole="checkbox"
					accessibilityState={{ checked: includeIdCard, disabled: isLoading }}
				>
					<Checkbox
						checked={includeIdCard}
						onCheckedChange={toggleIdCard}
						disabled={isLoading}
						style={styles.checkbox}
					/>
					<View surface="transparent" style={styles.optionText}>
						<Text style={styles.optionTitle}>
							{t("verification.code.shareIdCard")}
						</Text>
						<Text variant="muted" style={styles.optionHint}>
							{t("verification.code.shareIdCardHint")}
						</Text>
					</View>
				</TouchableOpacity>

				<View surface="transparent" style={styles.actions}>
					<Button
						variant="outline"
						style={styles.action}
						label={t("verification.code.newCode")}
						loading={isLoading}
						onPress={() => refresh()}
					/>
					<Button
						style={styles.action}
						label={t("verification.code.done")}
						onPress={() => onVisibleChange(false)}
					/>
				</View>

				{/* Every code handed out so far, and taking them back */}
				<TouchableOpacity
					onPress={() => {
						onVisibleChange(false);
						router.push("/verification-codes");
					}}
					activeOpacity={0.7}
					accessibilityRole="button"
				>
					<Text style={[styles.manageLink, { color: colors.primary }]}>
						{t("verification.codes.manageLink")}
					</Text>
				</TouchableOpacity>
			</ScrollView>
		</ModalUI>
	);
};

export default VerificationCodeModal;

const styles = StyleSheet.create({
	scroll: { maxHeight: "100%" },
	container: { padding: 24, gap: 12, alignItems: "center" },
	title: { fontWeight: "700", textAlign: "center" },
	description: { fontSize: 14, lineHeight: 20, textAlign: "center" },
	urlChip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: 999,
	},
	urlText: { fontSize: 14, fontWeight: "700" },
	loader: { marginVertical: 28 },
	error: { fontSize: 14, textAlign: "center", marginVertical: 24 },
	codeBox: {
		borderWidth: 1,
		borderRadius: 16,
		paddingVertical: 18,
		paddingHorizontal: 24,
		marginTop: 4,
		alignSelf: "stretch",
		alignItems: "center",
		gap: 6,
	},
	code: { fontSize: 34, fontWeight: "800", letterSpacing: 6 },
	codeTag: { flexDirection: "row", alignItems: "center", gap: 5 },
	codeTagText: { fontSize: 12, fontWeight: "700" },
	timer: { fontSize: 13, fontWeight: "600" },
	shareRow: { flexDirection: "row", gap: 10, alignSelf: "stretch" },
	shareButton: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		height: 42,
		borderRadius: 12,
		borderWidth: 1,
	},
	shareText: { fontSize: 14, fontWeight: "700" },
	qrBox: {
		alignSelf: "stretch",
		alignItems: "center",
		gap: 10,
		borderWidth: 1,
		borderRadius: 16,
		padding: 16,
	},
	qrPad: { padding: 12, backgroundColor: "#ffffff", borderRadius: 12 },
	qrHint: { fontSize: 12, textAlign: "center", lineHeight: 17 },
	optionRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		alignSelf: "stretch",
		borderWidth: 1,
		borderRadius: 14,
		padding: 12,
	},
	optionIcon: { alignSelf: "flex-start", marginTop: 1 },
	checkbox: {
		width: 22,
		height: 22,
		borderRadius: 6,
		alignSelf: "flex-start",
		marginTop: 1,
	},
	optionText: { flex: 1, gap: 2 },
	optionTitle: { fontSize: 14, fontWeight: "700" },
	optionHint: { fontSize: 12, lineHeight: 17 },
	minutesWrap: { flexDirection: "row", alignItems: "center", gap: 6 },
	minutesInput: {
		width: 52,
		height: 40,
		borderWidth: 1,
		borderRadius: 10,
		textAlign: "center",
		fontSize: 16,
		fontWeight: "700",
	},
	minutesUnit: { fontSize: 13 },
	actions: {
		flexDirection: "row",
		gap: 10,
		alignSelf: "stretch",
		marginTop: 4,
	},
	action: { flex: 1 },
	manageLink: { fontSize: 14, fontWeight: "700", paddingVertical: 4 },
});
