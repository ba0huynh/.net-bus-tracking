import { CircleCheck, Clock } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import { Skeleton } from "../../../components/ui/skeloton";
import type {
	JobDetailWorkerType,
	WorkerShiftType,
} from "../../../features/job/types/job-detail-worker.type";
import { AutoApplyRow } from "./auto-apply-row";
import { LeaveJobButton } from "./leave-job-button";
import ShiftList from "./shift-list";

export function ShiftsSection({
	job,
	isLoading,
	onApply,
	onProcessShift,
	isShiftProcessing,
}: {
	job?: JobDetailWorkerType;
	isLoading?: boolean;
	onApply: (shift?: WorkerShiftType) => void;
	onProcessShift: (shiftId: string, shift?: WorkerShiftType) => void;
	isShiftProcessing: (shiftId: string) => boolean;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { auth } = useAuth().state;
	const isOwnJob = auth?.user.id === job?.employer.id;

	if (isLoading || !job) {
		return (
			<View surface="transparent" style={styles.section}>
				<Skeleton width={140} height={20} />
				<Skeleton width={110} height={16} style={{ marginTop: 4 }} />
				{[1, 2].map((i) => (
					<View
						key={i}
						surface="surface"
						style={[styles.skeletonCard, { borderColor: colors.border }]}
					>
						<View surface="transparent" style={styles.skeletonTime}>
							<Skeleton width={48} height={18} />
							<Skeleton width={36} height={12} />
						</View>
						<View surface="transparent" style={styles.skeletonDetails}>
							<Skeleton width="50%" height={16} />
							<Skeleton width="30%" height={14} style={{ borderRadius: 999 }} />
						</View>
					</View>
				))}
			</View>
		);
	}

	const isJoined = job.status === "joined";
	const tone = isJoined ? colors.success : colors.warning;

	return (
		<View surface="transparent" style={styles.section}>
			{!isOwnJob && job.status !== null && (
				<View
					surface="transparent"
					style={[
						styles.callout,
						{
							backgroundColor: tone + "1A",
							borderColor: tone + "55",
						},
					]}
				>
					{isJoined ? (
						<CircleCheck size={18} color={tone} />
					) : (
						<Clock size={18} color={tone} />
					)}
					<View surface="transparent" style={styles.calloutText}>
						<Text style={[styles.calloutTitle, { color: colors.text }]}>
							{t("screens.jobDetail.alreadyApplied")}
						</Text>
						<Text variant="muted" style={styles.calloutSub}>
							{isJoined
								? t("screens.jobDetail.viewShiftsBelow")
								: t("screens.jobDetail.waitingApproval")}
						</Text>
					</View>
					<LeaveJobButton jobId={job.id} />
				</View>
			)}
			{!isOwnJob && isJoined && <AutoApplyRow job={job} />}
			<ShiftList
				job={job}
				onApply={onApply}
				onProcessShift={onProcessShift}
				isShiftProcessing={isShiftProcessing}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	section: { gap: 14 },
	callout: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		padding: 12,
		borderRadius: 14,
		borderWidth: 1,
	},
	calloutText: { flex: 1, gap: 2 },
	calloutTitle: { fontSize: 14, fontWeight: "700" },
	calloutSub: { fontSize: 12 },
	skeletonCard: {
		flexDirection: "row",
		gap: 14,
		padding: 14,
		borderRadius: 16,
		borderWidth: 1,
	},
	skeletonTime: { width: 64, gap: 6 },
	skeletonDetails: { flex: 1, gap: 8, justifyContent: "center" },
});
