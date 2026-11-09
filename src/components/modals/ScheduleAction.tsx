import { FontAwesome5 } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/ui/font-text";
import type { ScheduleType } from "@/features/availability/schedule.type";
import DateServices from "@/services/date.service";
import BottomSheet from "../bottom-sheet";
import useConfirm from "./use-confirm";

interface ScheduleActionModalProps {
	visible: boolean;
	onVisibleChange: (visible: boolean) => void;
	schedule: ScheduleType | null;
	onDelete: (scheduleId: string) => void;
	onEdit: () => void;
}

const ScheduleActionModal = ({
	visible,
	onVisibleChange,
	schedule,
	onDelete,
	onEdit,
}: ScheduleActionModalProps) => {
	const { t } = useTranslation();
	const { confirm, confirmElement } = useConfirm();

	const handleDelete = () => {
		if (!schedule) return;
		confirm({
			title: t("screens.availability.deleteScheduleTitle"),
			description: t("screens.availability.deleteScheduleMessage"),
			cancelLabel: t("screens.availability.cancel"),
			confirmLabel: t("screens.availability.delete"),
			variant: "destructive",
			onConfirm: () => {
				onDelete(schedule.id);
				onVisibleChange(false);
			},
		});
	};

	const handleEdit = () => {
		onEdit();
		onVisibleChange(false);
	};

	// ✅ Always render the sheet — guard the content, not the wrapper
	return (
		<BottomSheet visible={visible} onDismiss={() => onVisibleChange(false)}>
			{schedule ? (
				<View style={styles.container}>
					<Text style={styles.title}>
						{t("screens.availability.scheduleDetails")}
					</Text>

					<View style={styles.infoContainer}>
						<View style={styles.infoRow}>
							<FontAwesome5 name="calendar-alt" size={16} color="#3B82F6" />
							<Text style={styles.infoLabel}>
								{t("screens.availability.date")}:
							</Text>
							<Text style={styles.infoValue}>
								{DateServices.format({
									template: "date",
									date: schedule.startTime.toDate(),
								})}
							</Text>
						</View>

						<View style={styles.infoRow}>
							<FontAwesome5 name="clock" size={16} color="#3B82F6" />
							<Text style={styles.infoLabel}>
								{t("screens.availability.startTime")}:
							</Text>
							<Text style={styles.infoValue}>
								{DateServices.format({
									template: "time",
									date: schedule.startTime.toDate(),
								})}
							</Text>
						</View>
						{!schedule.startTime.isSame(schedule.endTime, "day") && (
							<View style={styles.infoRow}>
								<FontAwesome5 name="calendar-alt" size={16} color="#3B82F6" />
								<Text style={styles.infoLabel}>
									{t("screens.availability.date")}:
								</Text>
								<Text style={styles.infoValue}>
									{DateServices.format({
										template: "date",
										date: schedule.endTime.toDate(),
									})}
								</Text>
							</View>
						)}
						<View style={styles.infoRow}>
							<FontAwesome5 name="clock" size={16} color="#3B82F6" />
							<Text style={styles.infoLabel}>
								{t("screens.availability.endTime")}:
							</Text>
							<Text style={styles.infoValue}>
								{DateServices.format({
									template: "time",
									date: schedule.endTime.toDate(),
								})}
							</Text>
						</View>
					</View>

					<View style={styles.buttonContainer}>
						<TouchableOpacity style={styles.editButton} onPress={handleEdit}>
							<FontAwesome5 name="edit" size={16} color="#FFFFFF" />
							<Text style={styles.editButtonText}>
								{t("screens.availability.edit")}
							</Text>
						</TouchableOpacity>
						<TouchableOpacity
							style={styles.deleteButton}
							onPress={handleDelete}
						>
							<FontAwesome5 name="trash-alt" size={16} color="#FFFFFF" />
							<Text style={styles.deleteButtonText}>
								{t("screens.availability.delete")}
							</Text>
						</TouchableOpacity>
					</View>

					<TouchableOpacity
						style={styles.cancelButton}
						onPress={() => onVisibleChange(false)}
					>
						<Text style={styles.cancelButtonText}>
							{t("screens.availability.cancel")}
						</Text>
					</TouchableOpacity>
				</View>
			) : null}
			{confirmElement}
		</BottomSheet>
	);
};

export default ScheduleActionModal;

const styles = StyleSheet.create({
	// The sheet itself has no side padding, so without this the rows run into
	// its rounded edges.
	container: { width: "100%", padding: 20 },
	title: {
		fontSize: 20,
		fontWeight: "700",
		color: "#111827",
		marginBottom: 24,
		textAlign: "center",
	},
	infoContainer: {
		backgroundColor: "#F9FAFB",
		borderRadius: 12,
		padding: 16,
		marginBottom: 24,
		gap: 12,
	},
	infoRow: { flexDirection: "row", alignItems: "center", gap: 12 },
	infoLabel: {
		fontSize: 14,
		fontWeight: "600",
		color: "#6B7280",
		minWidth: 80,
	},
	infoValue: { fontSize: 15, fontWeight: "500", color: "#111827", flex: 1 },
	buttonContainer: { flexDirection: "row", gap: 12, marginBottom: 12 },
	editButton: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		paddingVertical: 14,
		backgroundColor: "#3B82F6",
		borderRadius: 10,
	},
	editButtonText: { fontSize: 16, fontWeight: "600", color: "#FFFFFF" },
	deleteButton: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		paddingVertical: 14,
		backgroundColor: "#EF4444",
		borderRadius: 10,
	},
	deleteButtonText: { fontSize: 16, fontWeight: "600", color: "#FFFFFF" },
	cancelButton: {
		paddingVertical: 14,
		alignItems: "center",
		borderRadius: 10,
		borderWidth: 1,
		borderColor: "#D1D5DB",
		backgroundColor: "#FFFFFF",
	},
	cancelButtonText: { fontSize: 16, color: "#6B7280", fontWeight: "600" },
});
