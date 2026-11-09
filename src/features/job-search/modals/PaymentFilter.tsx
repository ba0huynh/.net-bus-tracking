import { Check, Trash2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import BottomSheet from "@/components/bottom-sheet";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

interface PaymentFilterModalProps {
	visible: boolean;
	onVisibleChange: (visible: boolean) => void;
	onPaymentSelect: (
		payment: {
			minimumTotalPayment?: number;
			minimumHourlyPayment?: number;
		} | null,
	) => void;
	initialPayment: {
		minimumTotalPayment?: number | null;
		minimumHourlyPayment?: number | null;
	} | null;
}

const PaymentFilterModal = ({
	visible,
	onVisibleChange,
	initialPayment,
	onPaymentSelect,
}: PaymentFilterModalProps) => {
	const { t } = useTranslation();
	const { colors } = useTheme();

	const [minimumTotalPayment, setMinimumTotalPayment] = useState<string>(
		initialPayment?.minimumTotalPayment != null
			? String(initialPayment.minimumTotalPayment)
			: "",
	);
	const [minimumHourlyPayment, setMinimumHourlyPayment] = useState<string>(
		initialPayment?.minimumHourlyPayment != null
			? String(initialPayment.minimumHourlyPayment)
			: "",
	);

	useEffect(() => {
		if (!visible) return;

		setMinimumTotalPayment(
			initialPayment?.minimumTotalPayment != null
				? String(initialPayment.minimumTotalPayment)
				: "",
		);
		setMinimumHourlyPayment(
			initialPayment?.minimumHourlyPayment != null
				? String(initialPayment.minimumHourlyPayment)
				: "",
		);
	}, [
		visible,
		initialPayment?.minimumTotalPayment,
		initialPayment?.minimumHourlyPayment,
	]);

	const handleNumericChange =
		(setter: (val: string) => void) => (val: string) => {
			// allow only digits
			const cleaned = val.replace(/[^0-9]/g, "");
			setter(cleaned);
		};

	const handleSave = () => {
		const total = minimumTotalPayment ? Number(minimumTotalPayment) : undefined;
		const hourly = minimumHourlyPayment
			? Number(minimumHourlyPayment)
			: undefined;

		if (total === undefined && hourly === undefined) {
			onPaymentSelect(null);
		} else {
			onPaymentSelect({
				minimumTotalPayment: total,
				minimumHourlyPayment: hourly,
			});
		}
		onVisibleChange(false);
	};

	const handleClear = () => {
		setMinimumTotalPayment("");
		setMinimumHourlyPayment("");
		onPaymentSelect(null);
		onVisibleChange(false);
	};

	const hasValue = !!minimumTotalPayment || !!minimumHourlyPayment;
	const hasAppliedFilter =
		initialPayment?.minimumTotalPayment != null ||
		initialPayment?.minimumHourlyPayment != null;

	return (
		<BottomSheet visible={visible} onDismiss={() => onVisibleChange(false)}>
			<ScrollView
				style={[{ width: "100%", padding: 20 }]}
				contentContainerStyle={[
					{
						gap: 20,
					},
				]}
			>
				{/* Minimum total payment */}
				<View surface="transparent" style={styles.section}>
					<Text variant="caption" style={styles.sectionLabel}>
						{t("paymentFilter.minimumTotal")}
					</Text>
					<Input
						keyboardType="numeric"
						value={minimumTotalPayment}
						onChangeText={handleNumericChange(setMinimumTotalPayment)}
						placeholder={t("paymentFilter.minimumTotalPlaceholder")}
						suffix="đ"
					/>
				</View>

				{/* Minimum hourly payment */}
				<View surface="transparent" style={styles.section}>
					<Text variant="caption" style={styles.sectionLabel}>
						{t("paymentFilter.minimumHourly")}
					</Text>
					<Input
						keyboardType="numeric"
						value={minimumHourlyPayment}
						onChangeText={handleNumericChange(setMinimumHourlyPayment)}
						placeholder={t("paymentFilter.minimumHourlyPlaceholder")}
						suffix="đ/h"
					/>
				</View>

				{/* Footer */}
				<View
					surface="background"
					style={[styles.footer, { borderTopColor: colors.border }]}
				>
					{hasAppliedFilter && (
						<TouchableOpacity
							style={[styles.clearButton, { borderColor: colors.danger }]}
							onPress={handleClear}
						>
							<Trash2 size={15} color={colors.danger} />
							<Text style={[styles.clearButtonText, { color: colors.danger }]}>
								{t("paymentFilter.clear")}
							</Text>
						</TouchableOpacity>
					)}
					<TouchableOpacity
						style={[
							styles.saveButton,
							{ backgroundColor: colors.primary },
							!hasValue && { backgroundColor: colors.primaryMuted },
						]}
						onPress={handleSave}
						disabled={!hasValue}
					>
						<Check size={15} color="#fff" />
						<Text style={styles.saveButtonText}>
							{t("paymentFilter.apply")}
						</Text>
					</TouchableOpacity>
				</View>
			</ScrollView>
		</BottomSheet>
	);
};

export default PaymentFilterModal;

const styles = StyleSheet.create({
	scroll: {
		width: "100%",
		padding: 20,
	},
	container: {
		paddingBottom: 8,
		gap: 20,
	},
	section: {
		gap: 8,
	},
	sectionLabel: {
		textTransform: "uppercase",
		letterSpacing: 0.8,
		fontWeight: "600",
	},
	footer: {
		flexDirection: "row",
		gap: 12,
		paddingTop: 16,
		borderTopWidth: 1,
	},
	clearButton: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		paddingVertical: 12,
		borderRadius: 10,
		borderWidth: 1,
	},
	clearButtonText: {
		fontSize: 14,
		fontWeight: "600",
	},
	saveButton: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		paddingVertical: 12,
		borderRadius: 10,
	},
	saveButtonText: {
		fontSize: 14,
		color: "#fff",
		fontWeight: "600",
	},
});
