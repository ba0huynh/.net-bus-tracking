import { router } from "expo-router";
import { Building2, ChevronLeft, ChevronRight } from "lucide-react-native";
import { useMemo, useState } from "react";
import {
	ActivityIndicator,
	Image, 
	Pressable,
	ScrollView,
	StyleSheet,
	TextInput,
	useWindowDimensions,
	View } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useForm, useSelector } from "@tanstack/react-form";
import type { Bank } from "@/common/interfaces/Bank";
import BankSelectModal from "@/components/modals/BankSelect";
import { Text } from "@/components/ui/font-text";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { addBankAccount } from "@/features/bank-account/bank-account.keys";
import { type Colors, useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import { withRequireAuth } from "@/components/screens/RequireAuth";

const AddBankAccountScreen = () => {
	const insets = useSafeAreaInsets();
	const { colors, isDark } = useTheme();
	const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
	const { t } = useTranslate("view:bankAccounts.");
	const { auth } = useAuth().state;
	const { isDesktop } = useResponsive();
	const [bankSelectVisible, setBankSelectVisible] = useState(false);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const handleBack = () => {
		if (router.canGoBack()) {
			router.back();
		} else {
			router.replace("/bank-accounts");
		}
	};

	const form = useForm({
		defaultValues: {
			bank: null as Bank | null,
			accountNumber: "" },
		onSubmit: async ({ value }) => {
			if (!value.bank || !value.accountNumber.trim() || !auth) return;
			setError(null);
			setLoading(true);
			try {
				await addBankAccount(auth.session.token, {
					number: value.accountNumber.trim(),
					bankBin: String(value.bank.bin) });
				handleBack();
			} catch (e: any) {
				setError(e?.message ?? t("genericError"));
			} finally {
				setLoading(false);
			}
		} });

	const selectedBank = useSelector(form.store, (s) => s.values.bank);
	const isValid = useSelector(
		form.store,
		(s) => s.values.bank !== null && s.values.accountNumber.trim().length > 0,
	);

	const content = (
		<View style={[styles.container, { paddingTop: isDesktop ? 0 : insets.top }]}>
			{/* Header */}
			<View style={styles.header}>
				<View style={styles.headerInner}>
					<Pressable
						onPress={handleBack}
						hitSlop={12}
						accessibilityRole="button"
						accessibilityLabel={t("common.back", { defaultValue: "Quay lại" })}
						style={styles.backBtn}
					>
						<ChevronLeft size={22} color={colors.text} />
					</Pressable>
					<Text style={styles.title}>{t("addTitle")}</Text>
					<View style={styles.backBtn} />
				</View>
			</View>

			<ScrollView
				contentContainerStyle={[
					styles.body,
					{ paddingBottom: insets.bottom + 24 },
				]}
				keyboardShouldPersistTaps="handled"
			>
				<View style={styles.formWrap}>
					{/* Bank selector */}
					<form.Field name="bank">
						{(field) => {
							const currentBank = field.state.value;
							return (
								<>
									<Text style={styles.label}>{t("bank")}</Text>
									<Pressable
										style={styles.bankSelector}
										onPress={() => setBankSelectVisible(true)}
									>
										{currentBank ? (
											<>
												<Image
													source={{ uri: currentBank.logo }}
													style={styles.bankLogo}
													resizeMode="contain"
												/>
												<View style={styles.bankText}>
													<Text style={styles.bankShort}>
														{currentBank.shortName}
													</Text>
													<Text style={styles.bankName} numberOfLines={1}>
														{currentBank.name}
													</Text>
												</View>
											</>
										) : (
											<>
												<View style={styles.bankLogoPlaceholder}>
													<Building2 size={18} color={colors.textMuted} />
												</View>
												<Text style={styles.bankPlaceholder}>
													{t("selectBank")}
												</Text>
											</>
										)}
										<ChevronRight
											size={18}
											color={colors.textMuted}
											style={{ marginLeft: "auto" }}
										/>
									</Pressable>
								</>
							);
						}}
					</form.Field>

					{/* Account number */}
					<form.Field name="accountNumber">
						{(field) => (
							<>
								<Text style={[styles.label, { marginTop: 28 }]}>
									{t("accountNumber")}
								</Text>
								<TextInput
									style={styles.input}
									placeholder={t("accountNumberPlaceholder")}
									placeholderTextColor={colors.textMuted}
									value={field.state.value}
									onChangeText={field.handleChange}
									keyboardType="number-pad"
									autoCorrect={false}
								/>
							</>
						)}
					</form.Field>

					{error && <Text style={styles.errorText}>{error}</Text>}

					{/* Submit */}
					<Pressable
						style={[styles.submitBtn, !isValid && styles.submitBtnDisabled]}
						onPress={() => form.handleSubmit()}
						disabled={!isValid || loading}
					>
						{loading ? (
							<ActivityIndicator color={colors.background} />
						) : (
							<Text style={styles.submitText}>{t("add")}</Text>
						)}
					</Pressable>
				</View>
			</ScrollView>
		</View>
	);

	return (
		<>
			{content}
			<BankSelectModal
				visible={bankSelectVisible}
				onVisibleChange={setBankSelectVisible}
				onSelect={(bank) => form.setFieldValue("bank", bank)}
				selected={selectedBank}
			/>
		</>
	);
};

export default withRequireAuth(AddBankAccountScreen);

const makeStyles = (colors: Colors, isDark: boolean) =>
	StyleSheet.create({
		container: {
			flex: 1,
			backgroundColor: colors.background },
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
		backBtn: {
			width: 36,
			height: 36,
			alignItems: "center",
			justifyContent: "center" },
		title: {
			fontSize: 17,
			fontWeight: "600",
			color: colors.text },
		body: {
			paddingHorizontal: 20,
			paddingTop: 28 },
		formWrap: {
			width: "100%",
			maxWidth: 680,
			alignSelf: "center" },
		label: {
			fontSize: 13,
			fontWeight: "600",
			color: colors.textMuted,
			textTransform: "uppercase",
			letterSpacing: 0.5,
			marginBottom: 8 },
		bankSelector: {
			flexDirection: "row",
			alignItems: "center",
			backgroundColor: isDark ? colors.surface : "#ffffff",
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 12,
			padding: 12,
			minHeight: 60 },
		bankLogo: {
			width: 40,
			height: 40,
			borderRadius: 8,
			backgroundColor: colors.primaryMuted,
			marginRight: 12 },
		bankLogoPlaceholder: {
			width: 40,
			height: 40,
			borderRadius: 8,
			backgroundColor: colors.primaryMuted,
			alignItems: "center",
			justifyContent: "center",
			marginRight: 12 },
		bankText: {
			flex: 1 },
		bankShort: {
			fontSize: 15,
			fontWeight: "600",
			color: colors.text },
		bankName: {
			fontSize: 12,
			color: colors.textMuted,
			marginTop: 2 },
		bankPlaceholder: {
			fontSize: 15,
			color: colors.textMuted,
			flex: 1 },
		input: {
			backgroundColor: isDark ? colors.surface : "#ffffff",
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 12,
			paddingHorizontal: 14,
			paddingVertical: 14,
			fontSize: 15,
			color: colors.text },
		errorText: {
			marginTop: 12,
			fontSize: 13,
			color: colors.danger },
		submitBtn: {
			marginTop: 32,
			backgroundColor: colors.primary,
			borderRadius: 14,
			paddingVertical: 16,
			alignItems: "center",
			justifyContent: "center" },
		submitBtnDisabled: {
			backgroundColor: colors.border },
		submitText: {
			fontSize: 16,
			fontWeight: "600",
			color: colors.background } });
