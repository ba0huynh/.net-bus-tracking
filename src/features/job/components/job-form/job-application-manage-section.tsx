import { FileText, Info } from "lucide-react-native";
import type React from "react";
import { StyleSheet } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import type z from "zod";
import { Switch } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { JobSchema } from "@/entities/job.entity";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import Section from "../../../../components/section";

const ApplicationSchema = JobSchema.pick({
	allowApplication: true,
	approvalRequired: true,
	requiresIdentityVerification: true,
	requiresIdVisibilityConsent: true,
	requiresCheckIn: true,
});
type Application = z.infer<typeof ApplicationSchema>;

type Props = Application & {
	onApplicationChange: (key: keyof Application, value: boolean) => void;
};

export default function JobApplicationManageSection({
	allowApplication,
	approvalRequired,
	onApplicationChange,
	requiresIdVisibilityConsent,
	requiresIdentityVerification,
	requiresCheckIn,
}: Props) {
	const { colors } = useTheme();
	const { t } = useTranslate("comp:jobApplicationManageSection.");
	return (
		<Section title={t("title")} Icon={FileText}>
			<View
				surface="background"
				style={[styles.card, { borderColor: colors.border }]}
			>
				<View surface="transparent" style={styles.cardRow}>
					<View surface="transparent" style={styles.cardTextGroup}>
						<Text style={[styles.cardTitle, { color: colors.text }]}>
							{t("allowApplication.title")}
						</Text>
						<Text variant="muted" style={styles.cardDesc}>
							{t("allowApplication.description")}
						</Text>
					</View>
					<Switch
						checked={allowApplication}
						onCheckedChange={(checked) =>
							onApplicationChange("allowApplication", checked)
						}
					/>
				</View>

				<View surface="transparent" style={styles.tipRow}>
					<Info size={13} color={colors.primary} />
					<Text style={[styles.tipText, { color: colors.primary }]}>
						{t("allowApplication.tip")}
					</Text>
				</View>

				{allowApplication && (
					<Animated.View
						entering={FadeIn.duration(200)}
						exiting={FadeOut.duration(150)}
						style={{ gap: 10 }}
					>
						{/* Require Check-in */}
						<NestedToggleCard
							title={t("requireCheckIn.title")}
							description={t("requireCheckIn.description")}
							checked={requiresCheckIn}
							onCheckedChange={(checked) =>
								onApplicationChange("requiresCheckIn", checked)
							}
						/>

						{/* Approval Required */}
						<NestedToggleCard
							title={t("requireApproval.title")}
							description={t("requireApproval.description")}
							checked={approvalRequired}
							onCheckedChange={(checked) =>
								onApplicationChange("approvalRequired", checked)
							}
						/>

						{/* Identity Verification */}
						<NestedToggleCard
							title={t("requireIDVerify.title")}
							description={t("requireIDVerify.description")}
							tip={t("requireIDVerify.tip")}
							checked={requiresIdentityVerification}
							onCheckedChange={(checked) =>
								onApplicationChange("requiresIdentityVerification", checked)
							}
						>
							{requiresIdentityVerification && (
								<Animated.View
									entering={FadeIn.duration(200)}
									exiting={FadeOut.duration(150)}
								>
									<NestedToggleCard
										title={t("requireIDVisible.title")}
										description={t("requireIDVisible.description")}
										tip={t("requireIDVisible.tip")}
										checked={requiresIdVisibilityConsent}
										onCheckedChange={(checked) =>
											onApplicationChange(
												"requiresIdVisibilityConsent",
												checked,
											)
										}
									/>
								</Animated.View>
							)}
						</NestedToggleCard>
					</Animated.View>
				)}
			</View>
		</Section>
	);
}

// ── NestedToggleCard ──────────────────────────────────────────────────────────

function NestedToggleCard({
	title,
	description,
	tip,
	checked,
	onCheckedChange,
	children,
}: {
	title: string;
	description: string;
	tip?: string;
	checked: boolean;
	onCheckedChange: (v: boolean) => void;
	children?: React.ReactNode;
}) {
	const { colors } = useTheme();

	return (
		<View
			surface="transparent"
			style={[
				styles.nestedCard,
				{ borderColor: colors.border, backgroundColor: colors.background },
			]}
		>
			<View surface="transparent" style={styles.cardRow}>
				<View surface="transparent" style={styles.cardTextGroup}>
					<Text style={[styles.cardTitle, { color: colors.text }]}>
						{title}
					</Text>
					<Text variant="muted" style={styles.cardDesc}>
						{description}
					</Text>
				</View>
				<Switch checked={checked} onCheckedChange={onCheckedChange} />
			</View>

			{tip && (
				<View surface="transparent" style={styles.tipRow}>
					<Info size={13} color={colors.primary} />
					<Text style={[styles.tipText, { color: colors.primary }]}>{tip}</Text>
				</View>
			)}

			{children}
		</View>
	);
}

const styles = StyleSheet.create({
	card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 10 },
	cardRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 12,
	},
	cardTextGroup: { flex: 1, gap: 2 },
	cardTitle: { fontSize: 15, fontWeight: "700" },
	cardDesc: { fontSize: 12, lineHeight: 18 },
	tipRow: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 6,
		marginTop: 2,
	},
	tipText: { fontSize: 11, lineHeight: 16, flex: 1, fontStyle: "italic" },
	nestedCard: {
		borderWidth: 1,
		borderRadius: 10,
		padding: 14,
		gap: 10,
		marginTop: 4,
	},
});
