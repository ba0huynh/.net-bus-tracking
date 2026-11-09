import { useState } from "react";
import {
	ActivityIndicator,
	StyleSheet,
	TouchableOpacity,
	View,
} from "react-native";
import { RecurrenceEditEnum } from "@/common/interfaces/employer/Shift";
import { Text } from "@/components/ui/font-text";
import ModalUI from "../ui/modal";
import { RadioGroup, RadioGroupItem } from "../ui/RadioGroup";

interface RecurrenceActionModalProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onConfirm: (type: RecurrenceEditEnum) => void;
	isLoading?: boolean;
	actionType?: "edit" | "delete";
}

const OPTIONS = [
	{
		value: RecurrenceEditEnum.Single,
		label: "Chỉ ca này",
		descEdit: "Chỉ cập nhật ca này, các ca khác giữ nguyên",
		descDelete: "Chỉ xóa ca này, các ca khác giữ nguyên",
	},
	{
		value: RecurrenceEditEnum.Future,
		label: "Ca này và các ca sau",
		descEdit: "Cập nhật ca này và tất cả ca diễn ra sau này",
		descDelete: "Xóa ca này và tất cả ca diễn ra sau này",
	},
	{
		value: RecurrenceEditEnum.All,
		label: "Tất cả các ca",
		descEdit: "Cập nhật tất cả các ca chưa bắt đầu trong chuỗi",
		descDelete: "Xóa tất cả các ca chưa bắt đầu trong chuỗi",
	},
];

export function RecurrenceActionModal({
	open,
	onOpenChange,
	onConfirm,
	isLoading = false,
	actionType = "edit",
}: RecurrenceActionModalProps) {
	const [selectedType, setSelectedType] = useState<RecurrenceEditEnum>(
		RecurrenceEditEnum.Single,
	);

	const isDelete = actionType === "delete";

	return (
		<ModalUI visible={open} onVisibleChange={onOpenChange} mode="popup">
			{/* Header */}
			<Text style={styles.title}>
				{isDelete ? "Xóa ca lặp lại" : "Cập nhật ca lặp lại"}
			</Text>
			<Text style={styles.description}>
				{isDelete
					? "Ca này thuộc chuỗi ca lặp lại. Chọn phạm vi ca cần xóa."
					: "Ca này thuộc chuỗi ca lặp lại. Chọn phạm vi ca cần cập nhật."}
			</Text>

			{/* Options */}
			<RadioGroup
				value={selectedType}
				onValueChange={(v) => setSelectedType(v as RecurrenceEditEnum)}
				style={styles.radioGroup}
			>
				{OPTIONS.map((opt) => (
					<TouchableOpacity
						key={opt.value}
						onPress={() => setSelectedType(opt.value)}
						style={[
							styles.optionRow,
							selectedType === opt.value && styles.optionRowSelected,
						]}
						activeOpacity={0.7}
					>
						<RadioGroupItem value={opt.value} />
						<View style={styles.optionText}>
							<Text style={styles.optionLabel}>{opt.label}</Text>
							<Text style={styles.optionDesc}>
								{isDelete ? opt.descDelete : opt.descEdit}
							</Text>
						</View>
					</TouchableOpacity>
				))}
			</RadioGroup>

			{/* Footer */}
			<View style={styles.footer}>
				<TouchableOpacity
					onPress={() => onOpenChange(false)}
					disabled={isLoading}
					style={styles.cancelBtn}
					activeOpacity={0.7}
				>
					<Text style={styles.cancelLabel}>Hủy</Text>
				</TouchableOpacity>

				<TouchableOpacity
					onPress={() => onConfirm(selectedType)}
					disabled={isLoading}
					style={[
						styles.confirmBtn,
						isDelete ? styles.confirmBtnDelete : styles.confirmBtnDefault,
						isLoading && styles.btnDisabled,
					]}
					activeOpacity={0.8}
				>
					{isLoading ? (
						<ActivityIndicator size="small" color="#ffffff" />
					) : null}
					<Text style={styles.confirmLabel}>
						{isLoading
							? isDelete
								? "Đang xóa..."
								: "Đang cập nhật..."
							: isDelete
								? "Xóa"
								: "Cập nhật"}
					</Text>
				</TouchableOpacity>
			</View>
		</ModalUI>
	);
}

const styles = StyleSheet.create({
	title: {
		fontSize: 17,
		fontWeight: "600",
		color: "#111827",
		marginBottom: 6,
	},
	description: {
		fontSize: 13,
		color: "#6b7280",
		lineHeight: 18,
		marginBottom: 16,
	},
	radioGroup: {
		gap: 10,
	},
	optionRow: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 12,
		borderWidth: 1,
		borderColor: "#e5e7eb",
		borderRadius: 8,
		padding: 12,
	},
	optionRowSelected: {
		borderColor: "#2563eb",
		backgroundColor: "#eff6ff",
	},
	optionText: {
		flex: 1,
		gap: 3,
	},
	optionLabel: {
		fontSize: 14,
		fontWeight: "500",
		color: "#111827",
	},
	optionDesc: {
		fontSize: 12,
		color: "#6b7280",
		lineHeight: 17,
	},
	footer: {
		flexDirection: "row",
		gap: 10,
		marginTop: 20,
	},
	cancelBtn: {
		flex: 1,
		height: 44,
		borderRadius: 8,
		borderWidth: 1,
		borderColor: "#d1d5db",
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#ffffff",
	},
	cancelLabel: {
		fontSize: 14,
		fontWeight: "500",
		color: "#374151",
	},
	confirmBtn: {
		flex: 1,
		height: 44,
		borderRadius: 8,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
	},
	confirmBtnDefault: {
		backgroundColor: "#2563eb",
	},
	confirmBtnDelete: {
		backgroundColor: "#ef4444",
	},
	btnDisabled: {
		opacity: 0.6,
	},
	confirmLabel: {
		fontSize: 14,
		fontWeight: "600",
		color: "#ffffff",
	},
});
