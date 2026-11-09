import { StyleSheet, TouchableOpacity, View } from "react-native";
import type { ShiftWorkerType } from "@/features/shift-detail-employer/shift-detail-employer.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import WorkerItem from "./worker-item";

/**
 * Selectable worker line used by the worker list and by each slot card.
 *
 * The checkbox selects; the rest of the line (avatar, name) opens the worker's
 * profile, and the icons on the right keep their own actions. Siblings, never
 * nested: a pressable inside a pressable is an invalid <button> in <button> on
 * web, and the inner one swallowed the tap.
 */
export default function WorkerRow({
	worker,
	isSelected,
	onSelect,
	onChangeSlot,
}: {
	worker: ShiftWorkerType;
	isSelected: boolean;
	onSelect: (worker: ShiftWorkerType) => void;
	onChangeSlot: (worker: ShiftWorkerType) => void;
}) {
	const { colors } = useTheme();
	return (
		<View
			style={[
				styles.workerRow,
				isSelected && { backgroundColor: colors.primary + "14" },
			]}
		>
			<TouchableOpacity
				onPress={() => onSelect(worker)}
				activeOpacity={0.7}
				hitSlop={{ top: 10, bottom: 10, left: 10, right: 6 }}
				accessibilityRole="checkbox"
				accessibilityState={{ checked: isSelected }}
				style={styles.checkboxHit}
			>
				<View
					style={[
						styles.checkbox,
						isSelected && {
							borderColor: colors.primary,
							backgroundColor: colors.primary,
						},
					]}
				>
					{isSelected && <View style={styles.checkboxInner} />}
				</View>
			</TouchableOpacity>

			<View style={styles.workerItemWrapper}>
				{/* The body opens the worker's profile; only the checkbox selects. */}
				<WorkerItem worker={worker} onChangeSlot={onChangeSlot} />
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	workerRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingVertical: 6,
		paddingHorizontal: 12,
	},
	checkboxHit: { paddingVertical: 6, paddingRight: 4 },
	workerItemWrapper: { flex: 1, minWidth: 0 },
	checkbox: {
		width: 16,
		height: 16,
		borderRadius: 4,
		borderWidth: 1.5,
		borderColor: "#d1d5db",
		backgroundColor: "#f9fafb",
		alignItems: "center",
		justifyContent: "center",
		flexShrink: 0,
	},
	checkboxInner: {
		width: 6,
		height: 6,
		borderRadius: 1,
		backgroundColor: "#ffffff",
	},
});
