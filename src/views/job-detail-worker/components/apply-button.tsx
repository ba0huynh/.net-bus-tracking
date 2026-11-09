import { useTranslation } from "react-i18next";
import { Platform, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { shadow } from "@/common/styles/shadow";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { isUserIdVerified } from "@/features/verification/verification-status";
import { useTheme } from "@/hooks/contexts/theme.context";
import { Skeleton } from "../../../components/ui/skeloton";
import type { JobDetailWorkerType } from "../../../features/job/types/job-detail-worker.type";

export function ApplyButton({
	job,
	isLoading: isLoadingJob,
	onApply,
}: {
	job?: JobDetailWorkerType;
	isLoading?: boolean;
	onApply: () => void;
}) {
	const { t } = useTranslation();
	const insets = useSafeAreaInsets();
	const { colors } = useTheme();
	const { auth } = useAuth().state;
	const isOwnJob = auth?.user.id === job?.employer.id;

	const stickyStyle = [
		styles.stickyBottom,
		{
			paddingBottom: insets.bottom + 8,
			backgroundColor: colors.surface,
			borderTopColor: colors.border,
		},
	];

	if (isLoadingJob && !job) {
		return (
			<View style={stickyStyle}>
				<View surface="transparent" style={styles.stickyInner}>
					<Skeleton width="100%" height={48} style={{ borderRadius: 12 }} />
				</View>
			</View>
		);
	}

	if (!job || isOwnJob || !job.allowApplication) return null;

	return (
		<>
			{/* Sticky Bottom Bar. A `null` status covers both "never applied" and
          "off the job" — `exit` is what tells those apart, and it only changes
          what this says, since applying again is allowed after all three. */}
			{job.status === null ? (
				<View style={stickyStyle}>
					<View surface="transparent" style={styles.stickyInner}>
						{!!job.exit && (
							<View
								surface="transparent"
								style={[
									styles.requirementText,
									{
										backgroundColor: colors.background,
										borderColor: colors.border,
									},
								]}
							>
								<Text style={{ color: colors.textMuted, fontSize: 13 }}>
									{t(`screens.jobDetail.jobExit.${job.exit}`)}
								</Text>
							</View>
						)}
						{job.requiresIdentityVerification &&
							auth &&
							!isUserIdVerified(auth.user) && (
								<View
									surface="transparent"
									// The calendar's warning callout: tinted, with the words in
									// the body colour so they stay readable in both themes.
									style={[
										styles.requirementText,
										{
											backgroundColor: colors.warning + "1A",
											borderColor: colors.warning + "55",
										},
									]}
								>
									<Text
										style={{
											color: colors.text,
											fontSize: 13,
											fontWeight: "600",
										}}
									>
										{t("screens.jobDetail.identityVerificationRequired")}
									</Text>
								</View>
							)}
						<Button onPress={() => onApply()} style={styles.applyButton}>
							<Text
								style={[styles.applyButtonText, { color: colors.background }]}
							>
								{!auth
									? t("screens.jobDetail.loginToApply")
									: job.exit
										? t("screens.jobDetail.applyAgain")
										: t("screens.jobDetail.applyForJob")}
							</Text>
						</Button>
					</View>
				</View>
			) : job.status === "pending" ? (
				<View style={stickyStyle}>
					<View surface="transparent" style={styles.stickyInner}>
						<Button variant="secondary" disabled style={styles.applyButton}>
							<Text
								style={[styles.applyButtonText, { color: colors.textMuted }]}
							>
								{t("screens.jobDetail.waitingApproval")}
							</Text>
						</Button>
					</View>
				</View>
			) : null}
		</>
	);
}

const styles = StyleSheet.create({
	stickyBottom: {
		position: "absolute",
		bottom: 0,
		left: 0,
		right: 0,
		paddingHorizontal: 16,
		paddingTop: 12,
		borderTopWidth: 1,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: -4,
			opacity: 0.05,
			blur: 10,
			elevation: 20,
		}),
	},
	stickyInner: {
		width: "100%",
		maxWidth: Platform.OS === "web" ? 760 : undefined,
		alignSelf: "center",
	},
	applyButton: { width: "100%", height: 50, borderRadius: 14 },
	applyButtonText: { fontSize: 16, fontWeight: "700" },
	requirementText: {
		borderRadius: 14,
		borderWidth: 1,
		paddingHorizontal: 12,
		paddingVertical: 10,
		marginBottom: 10,
	},
});
