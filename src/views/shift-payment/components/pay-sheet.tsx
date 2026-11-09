import * as Clipboard from "expo-clipboard";
import { Image as ExpoImage } from "expo-image";
import { Copy } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import Toast from "react-native-toast-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { ShiftPaymentWorkerType } from "@/features/shift-payment/shift-payment.type";
import { ShiftPaymentStatusTypes } from "@/features/shift-payment/shift-payment.type";
import {
	formatVnd,
	parseAmountInput,
	vietQrUrl,
} from "@/features/shift-payment/vietqr";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

/** Bank name / account number with a copy button — a QR is not always scannable. */
export const CopyRow = ({ label, value }: { label: string; value: string }) => {
	const { colors } = useTheme();
	const { t } = useTranslate("view:shiftPayments.");
	return (
		<View surface="transparent" style={styles.copyRow}>
			<View surface="transparent" style={styles.copyText}>
				<Text variant="muted" style={styles.copyLabel}>
					{label}
				</Text>
				<Text style={[styles.copyValue, { color: colors.text }]} selectable>
					{value}
				</Text>
			</View>
			<TouchableOpacity
				hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
				onPress={async () => {
					await Clipboard.setStringAsync(value);
					Toast.show({ type: "success", text1: t("copied") });
				}}
			>
				<Copy size={18} color={colors.textMuted} />
			</TouchableOpacity>
		</View>
	);
};

export default function PaySheet({
	worker,
	amount,
	onAmountChange,
	addInfo,
	isRecording,
	error,
	onConfirm,
	onSaveAmount,
	onClose,
}: {
	worker: ShiftPaymentWorkerType;
	amount: number;
	onAmountChange: (amount: number) => void;
	addInfo: string;
	isRecording: boolean;
	error: string | null;
	/** `reason` is set only when the amount was changed and they gave one. */
	onConfirm: (reason?: string) => void;
	/**
	 * Saves a corrected amount without recording a payment. Only offered once
	 * the figure differs from what this shift has on file.
	 */
	onSaveAmount: (reason?: string) => void;
	onClose: () => void;
}) {
	const { colors } = useTheme();
	const { t } = useTranslate("view:shiftPayments.");
	const account = worker.bankAccount;

	// Rebuilt on every keystroke on purpose: the amount is encoded in the code,
	// so a cached URL would have the employer scanning yesterday's figure.
	const qrUrl = account
		? vietQrUrl({
				bin: account.bank.bin,
				accountNumber: account.number,
				amount,
				accountName: worker.user.name,
				addInfo,
			})
		: null;

	const amountChanged = amount > 0 && amount !== worker.payment.defaultAmount;
	const owed = worker.payment.defaultAmount;
	/**
	 * The worker took the shift for what it pays, so changing that is asked
	 * about first and they are told. Not when nothing was ever set — then the
	 * employer is filling the figure in, not changing it.
	 */
	const needsConfirm = amountChanged && owed > 0;
	/** Which button the confirmation is for, while it is open. */
	const [pending, setPending] = useState<"pay" | "save" | null>(null);
	const [reason, setReason] = useState("");

	function attempt(action: "pay" | "save") {
		if (needsConfirm) return setPending(action);
		if (action === "pay") onConfirm();
		else onSaveAmount();
	}

	function confirmChange() {
		const why = reason.trim() || undefined;
		const action = pending;
		setPending(null);
		if (action === "pay") onConfirm(why);
		else onSaveAmount(why);
	}

	return (
		<ModalUI visible onVisibleChange={onClose} mode="bottom-sheet">
			<ScrollView
				contentContainerStyle={styles.container}
				keyboardShouldPersistTaps="handled"
			>
				<Text variant="subheading" style={styles.title}>
					{t("paySheetTitle", { name: worker.user.name })}
				</Text>

				<View surface="transparent" style={styles.field}>
					<Text variant="muted" style={styles.fieldLabel}>
						{t("amountLabel")}
					</Text>
					<Input
						value={amount ? String(amount) : ""}
						onChangeText={(text) => onAmountChange(parseAmountInput(text))}
						keyboardType="number-pad"
						placeholder="0"
						suffix="đ"
					/>
					{amount > 0 && (
						<Text variant="muted" style={styles.amountHint}>
							{formatVnd(amount)}
						</Text>
					)}
				</View>

				{qrUrl ? (
					<View
						surface="transparent"
						style={[styles.qrBox, { borderColor: colors.border }]}
					>
						<ExpoImage
							// Keyed on the URL so a changed amount forces a fresh fetch
							// rather than showing the cached code for the old one.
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
					<Text style={[styles.error, { color: colors.danger }]}>{error}</Text>
				)}

				{/* Worded as a record of something already done — the app never moves
            money, and a button that reads like "send" invites the opposite. */}
				<Text variant="muted" style={styles.disclaimer}>
					{t("recordDisclaimer")}
				</Text>

				{/* Records the payment and settles the shift — with no bank account
            it is how a payment made some other way gets written down. */}
				<Button
					label={t("confirmTransferred")}
					loading={isRecording}
					disabled={amount === 0}
					onPress={() => attempt("pay")}
				/>

				{/* Changes what they are owed without saying anything was paid, so it
            only makes sense once the amount has actually been edited. */}
				{amountChanged && (
					<Button
						variant="outline"
						label={t("saveAmount")}
						disabled={isRecording}
						onPress={() => attempt("save")}
					/>
				)}
			</ScrollView>

			{/* Inside the sheet, so it opens over it rather than closing it. */}
			{pending && (
				<ModalUI
					visible
					mode="popup"
					onVisibleChange={(open) => !open && setPending(null)}
				>
					<Text variant="subheading" style={styles.title}>
						{t(
							amount > owed
								? "changeAmount.titleRaise"
								: "changeAmount.titleCut",
						)}
					</Text>
					<Text variant="muted" style={styles.changeBody}>
						{t(
							amount > owed ? "changeAmount.bodyRaise" : "changeAmount.bodyCut",
							{
								name: worker.user.name,
								from: formatVnd(owed),
								to: formatVnd(amount),
								diff: formatVnd(Math.abs(amount - owed)),
							},
						)}
					</Text>
					<View surface="transparent" style={styles.field}>
						<Text variant="muted" style={styles.fieldLabel}>
							{t("changeAmount.reasonLabel")}
						</Text>
						<Input
							value={reason}
							onChangeText={setReason}
							placeholder={t("changeAmount.reasonPlaceholder")}
							textarea={3}
							maxLength={500}
						/>
					</View>
					<View surface="transparent" style={styles.changeActions}>
						<Button
							variant="outline"
							size="sm"
							style={styles.changeAction}
							label={t("changeAmount.back")}
							onPress={() => setPending(null)}
						/>
						<Button
							size="sm"
							style={styles.changeAction}
							label={t("changeAmount.confirm")}
							onPress={confirmChange}
						/>
					</View>
				</ModalUI>
			)}
		</ModalUI>
	);
}

const styles = StyleSheet.create({
	container: { padding: 20, gap: 14 },
	title: { fontWeight: "700" },
	field: { gap: 6 },
	fieldLabel: {
		fontSize: 12,
		fontWeight: "600",
		textTransform: "uppercase",
		letterSpacing: 0.5,
	},
	amountHint: { fontSize: 13, fontWeight: "600", marginLeft: 4 },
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
	copyRow: { flexDirection: "row", alignItems: "center", gap: 12 },
	copyText: { flex: 1, gap: 2 },
	copyLabel: {
		fontSize: 11,
		fontWeight: "600",
		textTransform: "uppercase",
		letterSpacing: 0.5,
	},
	copyValue: { fontSize: 15, fontWeight: "700" },
	error: { fontSize: 13, fontWeight: "600" },
	disclaimer: { fontSize: 12, lineHeight: 17 },
	changeBody: { fontSize: 14, lineHeight: 20, marginTop: 8, marginBottom: 12 },
	changeActions: { flexDirection: "row", gap: 10, marginTop: 16 },
	changeAction: { flex: 1 },
});
