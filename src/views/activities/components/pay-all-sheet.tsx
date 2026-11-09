import { Image as ExpoImage } from "expo-image";
import { ActivityIndicator, ScrollView, StyleSheet } from "react-native";
import { Button } from "@/components/ui/button";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { PayAllPreparedType } from "@/features/shift/types/pending-payment.type";
import { formatVnd, vietQrUrl } from "@/features/shift-payment/vietqr";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import { CopyRow } from "@/views/shift-payment/components/pay-sheet";

/**
 * One QR for everything a worker is owed, across all their unpaid shifts.
 *
 * The amount is fixed rather than typed: it is the sum of the shares the
 * shifts were finished with, and each shift keeps its own on confirmation —
 * a typed figure could not be divided back up. Paying a single shift a
 * different amount is what the per-shift sheet is for.
 */
export default function PayAllSheet({
	prepared,
	isLoading,
	isConfirming,
	error,
	onConfirm,
	onClose,
}: {
	/** Null while the server is still working out the total and the shift ids. */
	prepared: PayAllPreparedType | null;
	isLoading: boolean;
	isConfirming: boolean;
	error: string | null;
	onConfirm: () => void;
	onClose: () => void;
}) {
	const { colors } = useTheme();
	const { t } = useTranslate("view:shiftPayments.");
	const { t: tp } = useTranslate("screens.employerPending.");
	const account = prepared?.bankAccount;

	const qrUrl =
		account && prepared
			? vietQrUrl({
					bin: account.bank.bin,
					accountNumber: account.number,
					amount: prepared.totalAmount,
					accountName: prepared.user.name,
					addInfo: tp("payAllReference", { count: prepared.shiftIds.length }),
				})
			: null;

	return (
		<ModalUI visible onVisibleChange={onClose} mode="bottom-sheet">
			<ScrollView contentContainerStyle={styles.container}>
				{isLoading || !prepared ? (
					<View surface="transparent" style={styles.loading}>
						<ActivityIndicator color={colors.primary} />
					</View>
				) : (
					<>
						<Text variant="subheading" style={styles.title}>
							{t("paySheetTitle", { name: prepared.user.name })}
						</Text>

						<View surface="transparent" style={styles.totalBox}>
							<Text variant="muted" style={styles.totalLabel}>
								{tp("payAllForShifts", { count: prepared.shiftIds.length })}
							</Text>
							<Text style={[styles.total, { color: colors.warning }]}>
								{formatVnd(prepared.totalAmount)}
							</Text>
						</View>

						{qrUrl ? (
							<View
								surface="transparent"
								style={[styles.qrBox, { borderColor: colors.border }]}
							>
								<ExpoImage
									key={qrUrl}
									source={{ uri: qrUrl }}
									style={styles.qr}
									contentFit="contain"
									transition={120}
								/>
							</View>
						) : (
							<Text style={[styles.noAccount, { color: colors.warning }]}>
								{t("noBankAccount")}
							</Text>
						)}

						{account && (
							<View surface="transparent" style={styles.details}>
								<CopyRow
									label={t("bankLabel")}
									value={account.bank.shortName ?? account.bank.name ?? ""}
								/>
								<CopyRow label={t("accountLabel")} value={account.number} />
							</View>
						)}

						{!!error && (
							<Text style={[styles.error, { color: colors.danger }]}>
								{error}
							</Text>
						)}

						{/* Worded as a record of something already done — the app never
                moves money. */}
						<Text variant="muted" style={styles.disclaimer}>
							{t("recordDisclaimer")}
						</Text>

						<Button
							label={t("confirmTransferred")}
							loading={isConfirming}
							onPress={onConfirm}
						/>
					</>
				)}
			</ScrollView>
		</ModalUI>
	);
}

const styles = StyleSheet.create({
	container: { padding: 20, gap: 14 },
	loading: { paddingVertical: 48, alignItems: "center" },
	title: { fontWeight: "700" },
	totalBox: { gap: 2 },
	totalLabel: {
		fontSize: 12,
		fontWeight: "600",
		textTransform: "uppercase",
		letterSpacing: 0.5,
	},
	total: { fontSize: 26, fontWeight: "800" },
	qrBox: {
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 1,
		borderRadius: 16,
		padding: 12,
	},
	qr: { width: 220, height: 220 },
	noAccount: { fontSize: 14, lineHeight: 20, textAlign: "center" },
	details: { gap: 10 },
	error: { fontSize: 13, lineHeight: 18 },
	disclaimer: { fontSize: 12, lineHeight: 17 },
});
