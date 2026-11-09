import { LogOut } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, TouchableOpacity } from "react-native";
import { ConfirmModal } from "@/components/modals/Confirm";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { leaveJob } from "@/features/job/job-detail-worker.actions";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * The way off the job. It used to sit under the employer's name, where it read
 * as something to do to the employer; beside "you have applied" it reads as
 * undoing that. The confirmation goes with it, so the two never come apart.
 */
export function LeaveJobButton({ jobId }: { jobId: string }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const {
		state: { auth },
		showAuthModal,
	} = useAuth();
	const [isLeaving, setIsLeaving] = useState(false);
	const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

	return (
		<>
			<TouchableOpacity
				style={[
					styles.button,
					{
						borderColor: colors.danger + "55",
						backgroundColor: colors.danger + "1A",
					},
				]}
				onPress={() => {
					if (!auth) return showAuthModal();
					setShowLeaveConfirm(true);
				}}
				disabled={isLeaving}
				activeOpacity={0.7}
				accessibilityRole="button"
				accessibilityLabel={t("screens.jobDetail.leaveJobTitle")}
			>
				{isLeaving ? (
					<ActivityIndicator size="small" color={colors.danger} />
				) : (
					<LogOut size={16} color={colors.danger} />
				)}
			</TouchableOpacity>

			<ConfirmModal
				visible={showLeaveConfirm}
				variant="destructive"
				title={t("screens.jobDetail.leaveJobTitle")}
				description={t("screens.jobDetail.leaveJobDescription")}
				onConfirm={async () => {
					if (!auth) return;
					setShowLeaveConfirm(false);
					setIsLeaving(true);
					await leaveJob({
						token: auth.session.token,
						jobId,
					});
					setIsLeaving(false);
				}}
				onCancel={() => setShowLeaveConfirm(false)}
			/>
		</>
	);
}

const styles = StyleSheet.create({
	// The calendar's 34-tall control, round-cornered like its icon buttons.
	button: {
		width: 34,
		height: 34,
		borderRadius: 12,
		borderWidth: 1,
		alignItems: "center",
		justifyContent: "center",
		flexShrink: 0,
	},
});
