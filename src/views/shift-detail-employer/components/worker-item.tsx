import { router } from "expo-router";
import { ArrowRightLeft, Eye, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/ui/font-text";
import Image from "@/components/ui/image";
import ModalUI from "@/components/ui/modal";
import { ShiftUserStatusEnum } from "@/constants/DatabaseEnum";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { handleShiftWorker } from "@/features/shift-detail-employer/shift-detail.actions";
import { useShiftDetail } from "@/features/shift-detail-employer/shift-detail.query";
import type { ShiftWorkerType } from "@/features/shift-detail-employer/shift-detail-employer.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import KickWorkersModal from "./kick-workers-modal";

const WorkerItem = ({
	worker,
	onChangeSlot,
	onPress,
}: {
	worker: ShiftWorkerType;
	onChangeSlot: (w: ShiftWorkerType) => void;
	/** What tapping the avatar and name does; opens the profile when not given. */
	onPress?: () => void;
	onShowRequest?: (userId: string, userName: string, shiftId: string) => void;
}) => {
	const [confirmVisible, setConfirmVisible] = useState(false);
	const { token } = useAuth();
	const handle = handleShiftWorker;
	const { t } = useTranslation();
	const { colors } = useTheme();

	// Watches the shift its screen has already read — a row is not a reason to
	// read it again.
	const shiftDetail = useShiftDetail(worker.shiftId, { fetch: false }).data;

	const slots = shiftDetail?.slots || [];
	const slotText = slots.find((s) => s.id === worker.slotId)?.title;

	/**
	 * The full dossier is a page now. `worker.jobId` comes with the row, so it
	 * needs no store lookup — the old modal read the job id off the shift list,
	 * which is empty when the shift detail is opened directly and crashed there.
	 */
	const openProfile = () => {
		// The shift goes along, so the profile can show how they stand on it.
		router.push(
			`/employer/jobs/${worker.jobId}/workers/${worker.id}?shiftId=${encodeURIComponent(worker.shiftId)}`,
		);
	};

	const handleWorkerPress = () => {
		if (onPress) onPress();
		else openProfile();
	};

	return (
		<View style={styles.row}>
			{/* Avatar + name + slot: one target */}
			<TouchableOpacity
				style={styles.identity}
				onPress={handleWorkerPress}
				activeOpacity={0.6}
			>
				<View style={styles.avatarWrapper}>
					<Image source={worker.image} style={styles.avatar} />
				</View>
				<View style={styles.info}>
					<Text style={styles.name} numberOfLines={1}>
						{worker.name}
					</Text>
					{slots.length > 0 && !slotText && (
						<Text style={styles.noSlot}>{t("WorkerItem.noSlotAssigned")}</Text>
					)}
				</View>
			</TouchableOpacity>

			{/* Actions */}
			<View style={styles.actions}>
				{slots.length > 0 && (
					<TouchableOpacity
						onPress={() => onChangeSlot(worker)}
						style={styles.iconBtn}
						activeOpacity={0.7}
						hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
					>
						<ArrowRightLeft size={16} color="#4f46e5" />
					</TouchableOpacity>
				)}
				<TouchableOpacity
					onPress={openProfile}
					style={styles.iconBtn}
					activeOpacity={0.7}
					hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
				>
					<Eye
						size={16}
						color={
							worker.status === ShiftUserStatusEnum.Confirmed
								? "#16a34a"
								: "#9ca3af"
						}
					/>
				</TouchableOpacity>
				<TouchableOpacity
					onPress={() => setConfirmVisible(true)}
					style={styles.iconBtn}
					activeOpacity={0.7}
					hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
				>
					<X size={16} color="#dc2626" />
				</TouchableOpacity>
			</View>

			{confirmVisible && (
				<KickWorkersModal
					names={[worker.name]}
					onConfirm={(reason) => {
						setConfirmVisible(false);
						handle({
							type: "kick",
							workerIds: worker.id,
							shiftId: worker.shiftId,
							token: token!,
							reason,
						});
					}}
					onCancel={() => setConfirmVisible(false)}
				/>
			)}
		</View>
	);
};

export default WorkerItem;

const styles = StyleSheet.create({
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		borderRadius: 8,
		paddingVertical: 6,
		paddingHorizontal: 4,
	},
	identity: {
		flex: 1,
		minWidth: 0,
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		alignSelf: "stretch",
	},
	avatarWrapper: {
		position: "relative",
	},
	avatar: {
		width: 28,
		height: 28,
		borderRadius: 14,
	},
	requestDot: {
		position: "absolute",
		top: -2,
		right: -2,
		width: 10,
		height: 10,
		borderRadius: 5,
		backgroundColor: "#ef4444",
		borderWidth: 2,
		borderColor: "#ffffff",
	},
	info: {
		flex: 1,
		minWidth: 0,
	},
	name: {
		fontSize: 13,
		fontWeight: "500",
		color: "#334155",
	},
	noSlot: {
		fontSize: 11,
		color: "#d97706",
		marginTop: 1,
	},
	actions: {
		flexDirection: "row",
		gap: 4,
	},
	iconBtn: {
		height: 28,
		width: 28,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 6,
	},
	choiceTitle: {
		fontSize: 16,
		fontWeight: "700",
		marginBottom: 4,
		textAlign: "center",
	},
	choiceSubtitle: {
		fontSize: 13,
		textAlign: "center",
		marginBottom: 16,
	},
	choiceBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		borderWidth: 1,
		borderRadius: 12,
		paddingHorizontal: 16,
		paddingVertical: 12,
		marginBottom: 10,
	},
	choiceBtnText: {
		fontSize: 14,
		fontWeight: "600",
	},
	choiceCancel: {
		alignItems: "center",
		paddingVertical: 8,
		marginTop: 2,
	},
	choiceCancelText: {
		fontSize: 14,
		fontWeight: "500",
	},
});
