import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { ChevronLeft, Copy, Eye, IdCard, KeyRound, ShieldOff } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	RefreshControl,
	ScrollView, 
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { ConfirmModal } from "@/components/modals/Confirm";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import useRefetchOnFocus from "@/features/query/refetch-on-focus.hook";
import VerificationApi, {
	type VerificationCodeItem,
	verificationCodeUrl } from "@/features/verification/verification.api";
import {
	useVerificationCodes,
	verificationCodeKeys } from "@/features/verification/verification-codes.query";
import { useTheme } from "@/hooks/contexts/theme.context";
import DateServices from "@/services/date.service";

type CodeStatus = "active" | "revoked" | "expired";

const statusOf = (item: VerificationCodeItem, now: number): CodeStatus =>
	item.revokedAt
		? "revoked"
		: new Date(item.expiresAt).getTime() <= now
			? "expired"
			: "active";

/** mm:ss until a time, never below zero. */
const remaining = (until: string, now: number) => {
	const s = Math.max(0, Math.ceil((new Date(until).getTime() - now) / 1000));
	return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
};

/**
 * Every verification code the user has handed out, so they can see which are
 * still working, how often each was looked up, and take any of them back.
 *
 * Expired codes stay listed until the server's cleanup clears them; revoked
 * ones show as such until then too.
 */
export default function VerificationCodesView() {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();

	const handleBack = () => {
		if (router.canGoBack()) {
			router.back();
		} else {
			router.replace("/verification");
		}
	};
	const queryClient = useQueryClient();
	const { data: codes, isError: hasFailed, refetch } = useVerificationCodes();
	const [isRefreshing, setIsRefreshing] = useState(false);
	const [now, setNow] = useState(() => Date.now());
	const [revokeTarget, setRevokeTarget] = useState<
		VerificationCodeItem | "all" | null
	>(null);

	// On every visit: a code minted on the verification screen should be here
	// when the user comes back.
	useRefetchOnFocus(refetch);

	// The countdowns tick while the page is open.
	useEffect(() => {
		const id = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(id);
	}, []);

	// Its own flag rather than the query's `isRefetching`: that is also true for
	// the re-read on every visit, which should not pull the spinner down by itself.
	const handleRefresh = async () => {
		setIsRefreshing(true);
		try {
			await refetch();
		} finally {
			setIsRefreshing(false);
		}
	};

	const activeCount = (codes ?? []).filter(
		(c) => statusOf(c, now) === "active",
	).length;

	const revoke = useMutation({
		mutationFn: async (target: VerificationCodeItem | "all") => {
			if (target === "all") await VerificationApi.revokeAllCodes();
			else await VerificationApi.revokeCode(target.id);
		},
		// Returned, so the button stays busy until the list shows the code as taken back.
		onSuccess: () => {
			Toast.show({ type: "success", text1: t("verification.codes.revoked") });
			return queryClient.invalidateQueries({
				queryKey: verificationCodeKeys.all });
		},
		onError: () => {
			Toast.show({
				type: "error",
				text1: t("verification.codes.revokeFailed") });
		} });
	/** Which revoke is mid-write, so only that button shows as busy. */
	const busyId = !revoke.isPending
		? null
		: revoke.variables === "all"
			? "all"
			: revoke.variables.id;

	const confirmRevoke = () => {
		const target = revokeTarget;
		setRevokeTarget(null);
		if (target) revoke.mutate(target);
	};

	const copyLink = async (item: VerificationCodeItem) => {
		const link = verificationCodeUrl(item.code);
		await Clipboard.setStringAsync(link);
		Toast.show({
			type: "success",
			text1: t("verification.code.linkCopied"),
			text2: link });
	};

	// Explicit backgrounds: textMuted is an rgb() string, so the "+ alpha hex"
	// trick used for the green one would not be a colour at all.
	const STATUS: Record<
		CodeStatus,
		{ label: string; tone: string; bg: string }
	> = {
		active: {
			label: t("verification.codes.statusActive"),
			tone: colors.success,
			bg: colors.success + "1F" },
		revoked: {
			label: t("verification.codes.statusRevoked"),
			tone: colors.danger,
			bg: colors.danger + "14" },
		expired: {
			label: t("verification.codes.statusExpired"),
			tone: colors.textMuted,
			bg: colors.border } };

	return (
		<View style={styles.container}>
			<ScrollView
				contentContainerStyle={[
					styles.content,
					{ paddingBottom: insets.bottom + 24 },
				]}
				alwaysBounceVertical
				refreshControl={
					<RefreshControl
						refreshing={isRefreshing}
						onRefresh={handleRefresh}
						tintColor={colors.primary}
						colors={[colors.primary]}
					/>
				}
			>
				<View surface="transparent" style={styles.desktopWrap}>
				<View surface="transparent" style={styles.header}>
					{isDesktop && (
						<TouchableOpacity
							onPress={handleBack}
							style={styles.backBtn}
							accessibilityRole="button"
							accessibilityLabel={t("common.back", { defaultValue: "Quay lại" })}
						>
							<ChevronLeft size={24} color={colors.primary} />
						</TouchableOpacity>
					)}
					<View surface="transparent" style={styles.headerText}>
						<Text style={[styles.title, { color: colors.text }]}>
							{t("verification.codes.title")}
						</Text>
						<Text variant="muted" style={styles.subtitle}>
							{t("verification.codes.subtitle")}
						</Text>
					</View>
				</View>

				{/* Take everything back at once — only when there is something live */}
				{activeCount > 0 && (
					<TouchableOpacity
						onPress={() => setRevokeTarget("all")}
						disabled={busyId !== null}
						activeOpacity={0.7}
						style={[
							styles.revokeAll,
							{
								borderColor: colors.danger + "55",
								backgroundColor: colors.danger + "10" },
						]}
						accessibilityRole="button"
					>
						{busyId === "all" ? (
							<ActivityIndicator size="small" color={colors.danger} />
						) : (
							<>
								<ShieldOff size={16} color={colors.danger} />
								<Text style={[styles.revokeAllText, { color: colors.danger }]}>
									{t("verification.codes.revokeAll", { count: activeCount })}
								</Text>
							</>
						)}
					</TouchableOpacity>
				)}

				{!codes && !hasFailed ? (
					<ActivityIndicator color={colors.primary} style={styles.loader} />
				) : hasFailed ? (
					<Text style={[styles.message, { color: colors.danger }]}>
						{t("verification.codes.loadFailed")}
					</Text>
				) : codes && codes.length === 0 ? (
					<View
						surface="surface"
						style={[styles.empty, { borderColor: colors.border }]}
					>
						<View
							surface="transparent"
							style={[
								styles.emptyIcon,
								{ backgroundColor: colors.primarySubtle },
							]}
						>
							<KeyRound size={22} color={colors.primary} />
						</View>
						<Text variant="muted" style={styles.message}>
							{t("verification.codes.empty")}
						</Text>
					</View>
				) : (
					(codes ?? []).map((item) => {
						const status = statusOf(item, now);
						const skin = STATUS[status];
						const live = status === "active";
						return (
							<View
								key={item.id}
								surface="surface"
								style={[
									styles.card,
									{ borderColor: colors.border, opacity: live ? 1 : 0.7 },
								]}
							>
								<View surface="transparent" style={styles.cardTop}>
									<Text
										style={[
											styles.code,
											{ color: colors.text },
											!live && styles.codeDead,
										]}
									>
										{item.code}
									</Text>
									<View
										surface="transparent"
										style={[styles.badge, { backgroundColor: skin.bg }]}
									>
										<View
											surface="transparent"
											style={[styles.dot, { backgroundColor: skin.tone }]}
										/>
										<Text style={[styles.badgeText, { color: skin.tone }]}>
											{live
												? `${skin.label} · ${remaining(item.expiresAt, now)}`
												: skin.label}
										</Text>
									</View>
								</View>

								<View surface="transparent" style={styles.metaRow}>
									<Text variant="muted" style={styles.meta}>
										{t("verification.codes.createdAt", {
											time: DateServices.format({
												template: "time",
												date: item.createdAt }),
											date: DateServices.format({
												formatOptions: { day: "numeric", month: "numeric" },
												date: item.createdAt }) })}
									</Text>
									<View surface="transparent" style={styles.metaItem}>
										<Eye size={13} color={colors.textMuted} />
										<Text variant="muted" style={styles.meta}>
											{t("verification.codes.views", { count: item.viewCount })}
										</Text>
									</View>
									{item.includeIdCard && (
										<View surface="transparent" style={styles.metaItem}>
											<IdCard size={13} color={colors.warning} />
											<Text
												style={[
													styles.meta,
													{ color: colors.warning, fontWeight: "700" },
												]}
											>
												{t("verification.codes.withIdCard")}
											</Text>
										</View>
									)}
								</View>

								{live && (
									<View
										surface="transparent"
										style={[styles.actions, { borderTopColor: colors.border }]}
									>
										<TouchableOpacity
											onPress={() => copyLink(item)}
											activeOpacity={0.7}
											style={styles.action}
											accessibilityRole="button"
										>
											<Copy size={15} color={colors.primary} />
											<Text
												style={[styles.actionText, { color: colors.primary }]}
											>
												{t("verification.code.copyLink")}
											</Text>
										</TouchableOpacity>
										<TouchableOpacity
											onPress={() => setRevokeTarget(item)}
											disabled={busyId !== null}
											activeOpacity={0.7}
											style={[
												styles.revoke,
												{ borderColor: colors.danger + "55" },
											]}
											accessibilityRole="button"
										>
											{busyId === item.id ? (
												<ActivityIndicator size="small" color={colors.danger} />
											) : (
												<>
													<ShieldOff size={14} color={colors.danger} />
													<Text
														style={[
															styles.revokeText,
															{ color: colors.danger },
														]}
													>
														{t("verification.codes.revoke")}
													</Text>
												</>
											)}
										</TouchableOpacity>
									</View>
								)}
							</View>
						);
					})
				)}

				<Text variant="muted" style={styles.footnote}>
					{t("verification.codes.footnote")}
				</Text>
				</View>
			</ScrollView>

			<ConfirmModal
				visible={revokeTarget !== null}
				variant="destructive"
				title={
					revokeTarget === "all"
						? t("verification.codes.revokeAllTitle")
						: t("verification.codes.revokeTitle", {
								code: revokeTarget?.code ?? "" })
				}
				description={t("verification.codes.revokeDescription")}
				confirmLabel={t("verification.codes.revoke")}
				onConfirm={confirmRevoke}
				onCancel={() => setRevokeTarget(null)}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	content: { padding: 16, gap: 12, flexGrow: 1 },
	desktopWrap: {
		width: "100%",
		maxWidth: 680,
		alignSelf: "center",
		gap: 12 },
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center" },
	header: { flexDirection: "row", alignItems: "center", gap: 12 },
	headerText: { flex: 1, gap: 4 },
	title: { fontSize: 24, fontWeight: "800", letterSpacing: -0.3 },
	subtitle: { fontSize: 13, lineHeight: 19 },
	revokeAll: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		height: 42,
		borderRadius: 12,
		borderWidth: 1 },
	revokeAllText: { fontSize: 14, fontWeight: "700" },
	loader: { marginTop: 40 },
	message: { fontSize: 14, textAlign: "center" },
	empty: {
		borderRadius: 16,
		borderWidth: 1,
		padding: 28,
		alignItems: "center",
		gap: 14 },
	emptyIcon: {
		width: 48,
		height: 48,
		borderRadius: 24,
		alignItems: "center",
		justifyContent: "center" },
	card: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
	cardTop: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 10,
		paddingHorizontal: 14,
		paddingTop: 14 },
	code: { fontSize: 22, fontWeight: "800", letterSpacing: 3 },
	codeDead: { textDecorationLine: "line-through" },
	badge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 9,
		paddingVertical: 4,
		borderRadius: 999 },
	dot: { width: 6, height: 6, borderRadius: 3 },
	badgeText: { fontSize: 12, fontWeight: "700" },
	metaRow: {
		flexDirection: "row",
		flexWrap: "wrap",
		alignItems: "center",
		columnGap: 14,
		rowGap: 4,
		paddingHorizontal: 14,
		paddingTop: 8,
		paddingBottom: 14 },
	metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
	meta: { fontSize: 12 },
	actions: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 14,
		paddingVertical: 10,
		borderTopWidth: 1 },
	action: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingVertical: 4 },
	actionText: { fontSize: 13, fontWeight: "700" },
	revoke: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 12,
		height: 32,
		borderRadius: 999,
		borderWidth: 1 },
	revokeText: { fontSize: 12, fontWeight: "700" },
	footnote: { fontSize: 12, lineHeight: 17, textAlign: "center", marginTop: 4 } });
