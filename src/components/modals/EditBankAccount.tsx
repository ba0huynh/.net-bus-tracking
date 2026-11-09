import { Building2, ChevronRight, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
	ActivityIndicator,
	Image,
	Pressable,
	StyleSheet,
	TextInput,
	View,
} from "react-native";
import { useForm, useSelector } from "@tanstack/react-form";
import type { Bank, BankAccount } from "@/common/interfaces/Bank";
import { Text } from "@/components/ui/font-text";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { updateBankAccount } from "@/features/bank-account/bank-account.keys";
import { type Colors, useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import ModalUI from "../ui/modal";
import BankSelectModal from "./BankSelect";

interface EditBankAccountModalProps {
	visible: boolean;
	onVisibleChange: (visible: boolean) => void;
	bankAccount: BankAccount | null;
}

const EditBankAccountModal = ({
	visible,
	onVisibleChange,
	bankAccount,
}: EditBankAccountModalProps) => {
	const { auth } = useAuth().state;
	const { colors, isDark } = useTheme();
	const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
	const { t } = useTranslate("view:bankAccounts.");
	const [bankSelectVisible, setBankSelectVisible] = useState(false);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const handleClose = () => {
		onVisibleChange(false);
		setError(null);
	};

	const form = useForm({
		defaultValues: {
			bank: bankAccount as Bank | null,
			accountNumber: bankAccount?.number ?? "",
		},
		onSubmit: async ({ value }) => {
			if (!value.bank || !value.accountNumber.trim() || !bankAccount || !auth) return;
			setError(null);
			setLoading(true);
			try {
				await updateBankAccount(auth.session.token, {
					bankAccountId: bankAccount.id,
					data: {
						number: value.accountNumber.trim(),
						bankBin: String(value.bank.bin),
					},
				});
				handleClose();
			} catch (e: any) {
				setError(e?.message ?? t("genericError"));
			} finally {
				setLoading(false);
			}
		},
	});

	// Seed fields when target changes
	useEffect(() => {
		if (!bankAccount) return;
		form.reset({
			bank: bankAccount,
			accountNumber: bankAccount.number,
		});
		setError(null);
	}, [bankAccount]);

	const selectedBank = useSelector(form.store, (s) => s.values.bank);

	const isDirty = useSelector(form.store, (s) => {
		if (!bankAccount) return false;
		return (
			s.values.accountNumber.trim() !== bankAccount.number ||
			s.values.bank?.bin !== bankAccount.bin
		);
	});

	const isValid = useSelector(
		form.store,
		(s) => s.values.bank !== null && s.values.accountNumber.trim().length > 0,
	);

	return (
		<>
			<ModalUI
				visible={visible}
				onVisibleChange={handleClose}
				mode="fullscreen"
			>
				<View style={styles.header}>
					<Text style={styles.title}>{t("editTitle")}</Text>
					<Pressable onPress={handleClose} hitSlop={12} style={styles.closeBtn}>
						<X size={20} color={colors.textMuted} />
					</Pressable>
				</View>

				<View style={styles.body}>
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

					<form.Field name="accountNumber">
						{(field) => (
							<>
								<Text style={[styles.label, { marginTop: 24 }]}>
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

					<Pressable
						style={[
							styles.submitBtn,
							(!isValid || !isDirty) && styles.submitBtnDisabled,
						]}
						onPress={() => form.handleSubmit()}
						disabled={!isValid || !isDirty || loading}
					>
						{loading ? (
							<ActivityIndicator color={colors.background} />
						) : (
							<Text style={styles.submitText}>{t("save")}</Text>
						)}
					</Pressable>
				</View>
			</ModalUI>

			<BankSelectModal
				visible={bankSelectVisible}
				onVisibleChange={setBankSelectVisible}
				onSelect={(bank) => form.setFieldValue("bank", bank)}
				selected={selectedBank}
			/>
		</>
	);
};

export default EditBankAccountModal;

const makeStyles = (colors: Colors, isDark: boolean) =>
	StyleSheet.create({
		header: {
			flexDirection: "row",
			alignItems: "center",
			justifyContent: "space-between",
			paddingHorizontal: 20,
			paddingTop: 8,
			paddingBottom: 12,
			borderBottomWidth: StyleSheet.hairlineWidth,
			borderBottomColor: colors.border,
		},
		title: { fontSize: 17, fontWeight: "600", color: colors.text },
		closeBtn: { padding: 4 },
		body: { flex: 1, paddingHorizontal: 20, paddingTop: 24 },
		label: {
			fontSize: 13,
			fontWeight: "600",
			color: colors.textMuted,
			textTransform: "uppercase",
			letterSpacing: 0.5,
			marginBottom: 8,
		},
		bankSelector: {
			flexDirection: "row",
			alignItems: "center",
			backgroundColor: isDark ? colors.surface : "#ffffff",
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 12,
			padding: 12,
			minHeight: 60,
		},
		bankLogo: {
			width: 40,
			height: 40,
			borderRadius: 8,
			backgroundColor: colors.primaryMuted,
			marginRight: 12,
		},
		bankLogoPlaceholder: {
			width: 40,
			height: 40,
			borderRadius: 8,
			backgroundColor: colors.primaryMuted,
			alignItems: "center",
			justifyContent: "center",
			marginRight: 12,
		},
		bankText: { flex: 1 },
		bankShort: { fontSize: 15, fontWeight: "600", color: colors.text },
		bankName: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
		bankPlaceholder: { fontSize: 15, color: colors.textMuted, flex: 1 },
		input: {
			backgroundColor: isDark ? colors.surface : "#ffffff",
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 12,
			paddingHorizontal: 14,
			paddingVertical: 14,
			fontSize: 15,
			color: colors.text,
		},
		errorText: { marginTop: 12, fontSize: 13, color: colors.danger },
		submitBtn: {
			marginTop: 32,
			backgroundColor: colors.primary,
			borderRadius: 14,
			paddingVertical: 16,
			alignItems: "center",
			justifyContent: "center",
		},
		submitBtnDisabled: { backgroundColor: colors.border },
		submitText: { fontSize: 16, fontWeight: "600", color: colors.background },
	});
