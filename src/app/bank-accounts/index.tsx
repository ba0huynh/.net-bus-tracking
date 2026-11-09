import { router } from "expo-router";
import {
	Building2,
	ChevronLeft,
	Pencil,
	Plus,
	Star,
	Trash2 } from "lucide-react-native";
import { useMemo, useState } from "react";
import {
	ActivityIndicator,
	FlatList,
	Image, 
	Pressable,
	StyleSheet,
	useWindowDimensions,
	View } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BankAccount } from "@/common/interfaces/Bank";
import { ConfirmModal } from "@/components/modals/Confirm";
import EditBankAccountModal from "@/components/modals/EditBankAccount";
import { Text } from "@/components/ui/font-text";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { deleteBankAccount } from "@/features/bank-account/bank-account.keys";
import { useBankAccounts } from "@/features/bank-account/bank-account.query";
import useViewMode from "@/features/view-mode/view-mode.hook";
import { type Colors, useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import { withRequireAuth } from "@/components/screens/RequireAuth";

const BankAccountsScreen = () => {
	const insets = useSafeAreaInsets();
	const { colors } = useTheme();
	const styles = useMemo(() => makeStyles(colors), [colors]);
	const { t } = useTranslate("view:bankAccounts.");
	const accounts = useBankAccounts();
	const bankAccounts = accounts.data ?? [];
	const { isDesktop } = useResponsive();
	const { isEmployer } = useViewMode();

	const handleBack = () => {
		if (router.canGoBack()) {
			router.back();
		} else {
			router.replace(isEmployer ? "/employer/profile" : "/profile");
		}
	};

	const {
		state: { auth },
		updateUser } = useAuth();
	const setDefaultBankAccount = async (bankAccountId: string) => {
		await updateUser({ defaultBankAccountId: bankAccountId });
	};
	// ────────────────────────────────────────────────────────────────────

	const [confirmTarget, setConfirmTarget] = useState<BankAccount | null>(null);
	const [editTarget, setEditTarget] = useState<BankAccount | null>(null);
	const [deletingId, setDeletingId] = useState<string | null>(null);
	const [settingDefaultId, setSettingDefaultId] = useState<string | null>(null);
	const defaultBankAccountId = auth?.user.defaultBankAccountId;
	// Until the list is here — and not for ever if reading it failed.
	const loading = accounts.data === undefined && !accounts.isError;

	const handleDelete = async (account: BankAccount) => {
		if (!auth) return;
		setDeletingId(account.id);
		await deleteBankAccount(auth.session.token, account.id);
		setDeletingId(null);
		setConfirmTarget(null);
	};

	const handleSetDefault = async (account: BankAccount) => {
		if (account.id === defaultBankAccountId) return;
		setSettingDefaultId(account.id);
		await setDefaultBankAccount(account.id);
		setSettingDefaultId(null);
	};
	const renderItem = ({ item }: { item: BankAccount }) => {
		const isDefault = item.id === defaultBankAccountId;
		const isDeleting = deletingId === item.id;
		const isSettingDefault = settingDefaultId === item.id;

		return (
			<View style={[styles.card, isDefault && styles.cardDefault]}>
				{item.logo ? (
					<Image
						source={{ uri: item.logo }}
						style={styles.logo}
						resizeMode="contain"
					/>
				) : (
					<View style={styles.logoPlaceholder}>
						<Building2 size={20} color={colors.textMuted} />
					</View>
				)}

				<View style={styles.cardText}>
					<View style={styles.cardTitleRow}>
						<Text style={styles.cardShort}>
							{item.shortName ?? t("unknownBank")}
						</Text>
						{isDefault && (
							<View style={styles.defaultBadge}>
								<Text style={styles.defaultBadgeText}>{t("defaultBadge")}</Text>
							</View>
						)}
					</View>
					<Text style={styles.cardNumber}>•••• {item.number.slice(-4)}</Text>
				</View>

				<View style={styles.actions}>
					<Pressable
						onPress={() => handleSetDefault(item)}
						hitSlop={10}
						disabled={isDefault || isSettingDefault}
						style={styles.actionBtn}
					>
						{isSettingDefault ? (
							<ActivityIndicator size="small" color={colors.warning} />
						) : (
							<Star
								size={20}
								color={isDefault ? colors.warning : colors.border}
								fill={isDefault ? colors.warning : "none"}
							/>
						)}
					</Pressable>

					<Pressable
						onPress={() => setEditTarget(item)}
						hitSlop={10}
						style={styles.actionBtn}
					>
						<Pencil size={20} color={colors.textMuted} />
					</Pressable>

					<Pressable
						onPress={() => setConfirmTarget(item)}
						hitSlop={10}
						disabled={isDeleting}
						style={styles.actionBtn}
					>
						{isDeleting ? (
							<ActivityIndicator size="small" color={colors.danger} />
						) : (
							<Trash2 size={20} color={colors.danger} />
						)}
					</Pressable>
				</View>
			</View>
		);
	};

	const content = (
		<View style={[styles.container, { paddingTop: isDesktop ? 0 : insets.top }]}>
			<View style={styles.header}>
				<View style={styles.headerInner}>
					<Pressable
						onPress={handleBack}
						hitSlop={12}
						accessibilityRole="button"
						accessibilityLabel={t("common.back", { defaultValue: "Quay lại" })}
						style={styles.headerBtn}
					>
						<ChevronLeft size={22} color={colors.text} />
					</Pressable>
					<Text style={styles.title}>{t("title")}</Text>
					<Pressable
						onPress={() => router.push("/bank-accounts/new")}
						hitSlop={12}
						accessibilityRole="button"
						accessibilityLabel={t("addTitle", { defaultValue: "Thêm tài khoản" })}
						style={styles.headerBtn}
					>
						<Plus size={22} color={colors.primary} />
					</Pressable>
				</View>
			</View>

			{loading ? (
				<ActivityIndicator
					style={styles.loadingCenter}
					color={colors.primary}
				/>
			) : (
				<FlatList
					data={bankAccounts}
					keyExtractor={(item) => item.id}
					contentContainerStyle={[
						styles.list,
						{ paddingBottom: insets.bottom + 24 },
					]}
					renderItem={renderItem}
					// Says what the star is for: payouts only ever go to the default.
					ListHeaderComponent={
						bankAccounts.length > 0 ? (
							<Text style={styles.hint}>{t("defaultHint")}</Text>
						) : undefined
					}
					ListEmptyComponent={
						<View style={styles.empty}>
							<Building2 size={40} color={colors.border} />
							<Text style={styles.emptyTitle}>{t("emptyTitle")}</Text>
							<Text style={styles.emptySub}>{t("emptySub")}</Text>
						</View>
					}
				/>
			)}
		</View>
	);

	return (
		<>
			{content}

			<EditBankAccountModal
				visible={editTarget !== null}
				onVisibleChange={(v) => {
					if (!v) setEditTarget(null);
				}}
				bankAccount={editTarget}
			/>
			<ConfirmModal
				visible={confirmTarget !== null}
				title={t("removeTitle")}
				description={
					confirmTarget
						? t("removeDescription", {
								bank: confirmTarget.shortName ?? t("thisAccount"),
								last4: confirmTarget.number.slice(-4) })
						: ""
				}
				confirmLabel={t("remove")}
				cancelLabel={t("cancel")}
				variant="destructive"
				onConfirm={() => confirmTarget && handleDelete(confirmTarget)}
				onCancel={() => setConfirmTarget(null)}
			/>
		</>
	);
};

export default withRequireAuth(BankAccountsScreen);

const makeStyles = (colors: Colors) =>
	StyleSheet.create({
		container: { flex: 1, backgroundColor: colors.background },
		header: {
			borderBottomWidth: StyleSheet.hairlineWidth,
			borderBottomColor: colors.border,
			paddingHorizontal: 16,
			paddingVertical: 12 },
		headerInner: {
			flexDirection: "row",
			alignItems: "center",
			justifyContent: "space-between",
			width: "100%",
			maxWidth: 680,
			alignSelf: "center" },
		headerBtn: {
			width: 36,
			height: 36,
			alignItems: "center",
			justifyContent: "center" },
		title: { fontSize: 17, fontWeight: "600", color: colors.text },
		loadingCenter: { marginTop: 60 },
		list: {
			paddingHorizontal: 16,
			paddingTop: 16,
			gap: 12,
			width: "100%",
			maxWidth: 680,
			alignSelf: "center" },
		card: {
			flexDirection: "row",
			alignItems: "center",
			backgroundColor: colors.surface,
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 14,
			padding: 14 },
		cardDefault: {
			borderColor: colors.primary,
			backgroundColor: colors.primarySubtle },
		logo: {
			width: 44,
			height: 44,
			borderRadius: 10,
			backgroundColor: colors.primaryMuted,
			marginRight: 12 },
		logoPlaceholder: {
			width: 44,
			height: 44,
			borderRadius: 10,
			backgroundColor: colors.primaryMuted,
			alignItems: "center",
			justifyContent: "center",
			marginRight: 12 },
		cardText: { flex: 1 },
		cardTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
		cardShort: { fontSize: 15, fontWeight: "600", color: colors.text },
		defaultBadge: {
			backgroundColor: colors.primary,
			borderRadius: 6,
			paddingHorizontal: 6,
			paddingVertical: 2 },
		defaultBadgeText: {
			fontSize: 11,
			fontWeight: "600",
			color: colors.background },
		cardNumber: { fontSize: 13, color: colors.textMuted, marginTop: 3 },
		actions: {
			flexDirection: "row",
			alignItems: "center",
			gap: 4,
			marginLeft: 8 },
		actionBtn: {
			width: 36,
			height: 36,
			alignItems: "center",
			justifyContent: "center" },
		empty: { alignItems: "center", marginTop: 80, gap: 8 },
		emptyTitle: {
			fontSize: 16,
			fontWeight: "600",
			color: colors.text,
			marginTop: 8 },
		emptySub: { fontSize: 14, color: colors.textMuted },
		hint: { fontSize: 13, lineHeight: 18, color: colors.textMuted } });
