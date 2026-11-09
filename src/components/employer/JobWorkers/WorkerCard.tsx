import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet } from "react-native";
import { shadow } from "@/common/styles/shadow";
import { JobUserStatusTypes } from "@/common/types/entity.type";
import { ConfirmModal } from "@/components/modals/Confirm";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import type { JobWorkerType } from "@/features/job-worker-list/job-worker.type";
import { setJobWorkerStatus } from "@/features/job-worker-list/job-workers.actions";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import KickWorkersModal from "@/views/shift-detail-employer/components/kick-workers-modal";

type Worker = JobWorkerType;

const WorkerCard = ({
	worker,
	onPress,
}: {
	worker: Worker;
	onPress: () => void;
}) => {
	const { colors } = useTheme();
	const { t } = useTranslate("screens.workerDetails.");
	const { token } = useAuth();
	const [actionLoading, setActionLoading] = useState<
		"confirm" | "reject" | null
	>(null);
	const isPending = worker.status === JobUserStatusTypes.Pending;
	const handleWorkerStaus = setJobWorkerStatus;

	/**
	 * The ✕ takes the worker off the job entirely — a kick for someone who has
	 * joined, a rejection for an applicant — and they have to apply again either
	 * way, so it asks first.
	 */
	const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);

	/** `reason` only for a worker let go; with one, they are notified. */
	const handleReject = async (reason?: string) => {
		setShowRemoveConfirm(false);
		if (actionLoading) return;
		setActionLoading("reject");
		try {
			await handleWorkerStaus(token!, {
				jobId: worker.jobId,
				workerId: worker.id,
				status: null,
				reason,
			});
		} finally {
			setActionLoading(null);
		}
	};

	const handleConfirm = async () => {
		if (actionLoading) return;
		setActionLoading("confirm");
		try {
			await handleWorkerStaus(token!, {
				jobId: worker.jobId,
				workerId: worker.id,
				status: JobUserStatusTypes.Joined,
			});
		} finally {
			setActionLoading(null);
		}
	};

	return (
		<Pressable
			style={[
				styles.card,
				{
					backgroundColor: colors.surface,
					...shadow({
						color: colors.text,
						offsetX: 0,
						offsetY: 1,
						opacity: 0.06,
						blur: 3,
						elevation: 2,
					}),
				},
			]}
			onPress={onPress}
		>
			<View surface="surface" style={styles.cardLeft}>
				<Image source={worker.image} style={styles.avatar} />
				<View surface="surface" style={styles.cardInfo}>
					<Text variant="subheading" style={styles.cardName}>
						{worker.name}
					</Text>
				</View>
			</View>

			<View surface="surface" style={styles.actions}>
				<Pressable
					style={[
						styles.actionBtn,
						{ backgroundColor: colors.dangerSubtle },
						!!actionLoading && styles.actionBtnDisabled,
					]}
					onPress={(e) => {
						e.stopPropagation?.();
						setShowRemoveConfirm(true);
					}}
					disabled={!!actionLoading}
					hitSlop={6}
				>
					{actionLoading === "reject" ? (
						<ActivityIndicator size="small" color={colors.danger} />
					) : (
						<Text style={[styles.actionSymbol, { color: colors.danger }]}>
							✕
						</Text>
					)}
				</Pressable>

				{isPending && (
					<Pressable
						style={[
							styles.actionBtn,
							{ backgroundColor: colors.successSubtle },
							!!actionLoading && styles.actionBtnDisabled,
						]}
						onPress={(e) => {
							e.stopPropagation?.();
							handleConfirm();
						}}
						disabled={!!actionLoading}
						hitSlop={6}
					>
						{actionLoading === "confirm" ? (
							<ActivityIndicator size="small" color={colors.success} />
						) : (
							<Text style={[styles.actionSymbol, { color: colors.success }]}>
								✓
							</Text>
						)}
					</Pressable>
				)}
			</View>

			{showRemoveConfirm && isPending && (
				<ConfirmModal
					visible
					variant="destructive"
					title={t("rejectWorkerConfirmTitle")}
					description={t("rejectWorkerDescription", { name: worker.name })}
					confirmLabel={t("reject")}
					cancelLabel={t("translation:common.cancel")}
					onConfirm={() => handleReject()}
					onCancel={() => setShowRemoveConfirm(false)}
				/>
			)}
			{/* Someone already on the job: let go, with an optional reason that is
          sent to them. */}
			{showRemoveConfirm && !isPending && (
				<KickWorkersModal
					names={[worker.name]}
					title={t("removeWorkerConfirmTitle")}
					description={t("removeWorkerDescription", { name: worker.name })}
					confirmLabel={t("remove")}
					onConfirm={handleReject}
					onCancel={() => setShowRemoveConfirm(false)}
				/>
			)}
		</Pressable>
	);
};

export default WorkerCard;

const styles = StyleSheet.create({
	actionBtnDisabled: {
		opacity: 0.55,
	},
	actions: {
		flexDirection: "row",
		gap: 8,
		alignItems: "center",
		marginLeft: 8,
	},
	actionBtn: {
		width: 34,
		height: 34,
		borderRadius: 17,
		alignItems: "center",
		justifyContent: "center",
	},
	actionSymbol: {
		fontSize: 14,
		fontWeight: "700",
	},
	card: {
		borderRadius: 12,
		padding: 14,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
	},
	cardLeft: { flexDirection: "row", gap: 12, flex: 1 },
	avatar: { width: 44, height: 44, borderRadius: 22 },
	cardInfo: { flex: 1, gap: 2 },
	cardName: { fontSize: 15, fontWeight: "600" },
});
