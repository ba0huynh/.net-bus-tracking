import { Check } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/ui/font-text";
import ModalUI from "@/components/ui/modal";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { handleShiftWorker } from "@/features/shift-detail-employer/shift-detail.actions";
import { useShiftDetail } from "@/features/shift-detail-employer/shift-detail.query";
import type { ShiftWorkerType } from "@/features/shift-detail-employer/shift-detail-employer.type";

interface SlotAssignmentDialogProps {
	isOpen: boolean;
	onClose: () => void;
	workers: ShiftWorkerType[];
}
const SlotAssignmentModal = ({
	isOpen,
	onClose,
	workers,
}: SlotAssignmentDialogProps) => {
	const { t } = useTranslation();
	const { token } = useAuth();
	// The picker is always opened for workers of one shift, which the screen
	// behind it has already read.
	const shiftDetail = useShiftDetail(workers[0]?.shiftId, {
		fetch: false,
	}).data;
	const handleWorkerInfo = handleShiftWorker;
	const shiftWorkers = shiftDetail?.workers ?? [];

	const [selectedSlotId, setSelectedSlotId] = useState<string | null>(
		workers.length === 1 ? workers[0].slotId : null,
	);

	const slots = (shiftDetail?.slots ?? []).map((slot) => ({
		...slot,
		shiftId: shiftDetail!.id,
	}));

	const slotsWithUsers = slots.map((slot) => ({
		...slot,
		assignedUsers: shiftWorkers.filter((u) => u.slotId === slot.id),
	}));

	const [isAssigning, setIsAssigning] = useState(false);

	/**
	 * Closes only once the server has answered. The page that opened the picker
	 * re-reads its list as it closes, and closing first let that read land
	 * before the assignment did — leaving the worker listed as still waiting.
	 */
	const handleAssignSlot = async (slotId: string | null) => {
		if (isAssigning) return;
		setIsAssigning(true);
		try {
			await handleWorkerInfo({
				type: "update",
				payload: { slotId },
				shiftId: workers[0].shiftId,
				workerIds: workers.map((w) => w.id),
				token: token!,
			});
		} finally {
			setIsAssigning(false);
			onClose();
		}
	};

	return (
		<ModalUI visible={isOpen} onVisibleChange={onClose} mode="bottom-sheet">
			{/* Gradient header */}
			<View style={styles.header}>
				<Text style={styles.headerTitle}>
					{t("SlotAssignmentModal.assignSlot")}
				</Text>
				{workers.length === 1 && (
					<Text style={styles.headerDesc}>{workers[0].name}</Text>
				)}
			</View>

			{/* Slot list */}
			<ScrollView
				style={styles.scroll}
				contentContainerStyle={styles.scrollContent}
				keyboardShouldPersistTaps="handled"
			>
				{/* No slot option */}
				<SlotOption
					label={t("SlotAssignmentModal.noSpecificSlot")}
					isSelected={selectedSlotId === null}
					onPress={() => setSelectedSlotId(null)}
				/>

				{slotsWithUsers.map((slot) => (
					<SlotOption
						key={slot.id}
						label={slot.title}
						subLabel={
							slot.assignedUsers.length > 0
								? slot.assignedUsers.length === 1
									? t("SlotAssignmentModal.workerAssigned.one", { count: 1 })
									: t("SlotAssignmentModal.workerAssigned.other", {
											count: slot.assignedUsers.length,
										})
								: undefined
						}
						showDot
						isSelected={selectedSlotId === slot.id}
						onPress={() => setSelectedSlotId(slot.id)}
					/>
				))}
			</ScrollView>

			{/* Footer */}
			<View style={styles.footer}>
				<TouchableOpacity
					onPress={onClose}
					style={styles.cancelBtn}
					activeOpacity={0.7}
				>
					<Text style={styles.cancelLabel}>
						{t("SlotAssignmentModal.cancel")}
					</Text>
				</TouchableOpacity>
				<TouchableOpacity
					onPress={() => handleAssignSlot(selectedSlotId)}
					disabled={isAssigning}
					style={[styles.assignBtn, isAssigning && { opacity: 0.6 }]}
					activeOpacity={0.8}
				>
					<Text style={styles.assignLabel}>
						{t("SlotAssignmentModal.assign")}
					</Text>
				</TouchableOpacity>
			</View>
		</ModalUI>
	);
};

export default SlotAssignmentModal;

// ── SlotOption ────────────────────────────────────────────────────────────────

const SlotOption = ({
	label,
	subLabel,
	showDot,
	isSelected,
	onPress,
}: {
	label: string;
	subLabel?: string;
	showDot?: boolean;
	isSelected: boolean;
	onPress: () => void;
}) => (
	<TouchableOpacity
		onPress={onPress}
		style={[styles.optionBtn, isSelected && styles.optionBtnSelected]}
		activeOpacity={0.7}
	>
		<View style={styles.optionLeft}>
			{showDot && <View style={styles.dot} />}
			<View>
				<Text style={styles.optionLabel}>{label}</Text>
				{subLabel && <Text style={styles.optionSubLabel}>{subLabel}</Text>}
			</View>
		</View>
		{isSelected && <Check size={18} color="#4f46e5" />}
	</TouchableOpacity>
);

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
	header: {
		paddingHorizontal: 16,
		paddingVertical: 16,
		backgroundColor: "#4f46e5",
		borderTopLeftRadius: 16,
		borderTopRightRadius: 16,
		gap: 4,
	},
	headerTitle: {
		fontSize: 20,
		fontWeight: "700",
		color: "#ffffff",
	},
	headerDesc: {
		fontSize: 13,
		color: "#e0e7ff",
	},
	scroll: {
		maxHeight: 360,
	},
	scrollContent: {
		padding: 16,
		gap: 10,
	},
	optionBtn: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		padding: 14,
		borderRadius: 10,
		borderWidth: 2,
		borderColor: "#e5e7eb",
		backgroundColor: "#ffffff",
	},
	optionBtnSelected: {
		borderColor: "#4f46e5",
		backgroundColor: "#eef2ff",
	},
	optionLeft: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		flex: 1,
	},
	dot: {
		width: 12,
		height: 12,
		borderRadius: 6,
		backgroundColor: "#22c55e",
		flexShrink: 0,
	},
	optionLabel: {
		fontSize: 14,
		fontWeight: "500",
		color: "#334155",
	},
	optionSubLabel: {
		fontSize: 12,
		color: "#6b7280",
		marginTop: 1,
	},
	footer: {
		flexDirection: "row",
		gap: 12,
		paddingHorizontal: 16,
		paddingVertical: 14,
		borderTopWidth: 1,
		borderTopColor: "#e5e7eb",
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
	assignBtn: {
		flex: 1,
		height: 44,
		borderRadius: 8,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#4f46e5",
	},
	assignLabel: {
		fontSize: 14,
		fontWeight: "600",
		color: "#ffffff",
	},
});
