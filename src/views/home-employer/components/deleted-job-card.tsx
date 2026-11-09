import { Trash2, Undo2 } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import { ConfirmModal } from "@/components/modals/Confirm";
import { Button } from "@/components/ui/button";
import RenderHTML from "@/components/ui/RenderHTML";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { JobItemEmployerType } from "@/features/job/types/job-list-employer.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import { formatDate } from "@/services/date.service";

/**
 * A deleted job, in the bin: what it was, when it was deleted and when it goes
 * for good, and a way to bring it back. A deleted job's screens answer "not
 * found", so there is nothing to open from here.
 */
export default function DeletedJobCard({
	job,
	onRestore,
	restoring = false,
	onPurge,
	purging = false,
	busy = false,
}: {
	job: JobItemEmployerType;
	/** Brings the job back. Only offered to its owner, who is the one who can. */
	onRestore: () => void;
	restoring?: boolean;
	/** Deletes the job for good now. Only offered to who may: the organization's owner. */
	onPurge: () => void;
	purging?: boolean;
	/** Some job is being deleted for good: the buttons wait. */
	busy?: boolean;
}) {
	const [confirmVisible, setConfirmVisible] = useState(false);
	const { t } = useTranslation();
	const { colors } = useTheme();
	const date = (value?: string | null) =>
		value ? formatDate({ date: value, template: "date" }) : "";

	return (
		<View
			surface="surface"
			style={[styles.card, { borderColor: colors.border }]}
		>
			<View
				surface="transparent"
				style={[styles.accentBar, { backgroundColor: colors.danger }]}
			/>
			<View surface="transparent" style={styles.body}>
				{job.title && (
					<Text variant="heading" style={styles.title} numberOfLines={2}>
						{job.title}
					</Text>
				)}
				{(() => {
					const placeName = Array.isArray(job.place)
						? job.place.map((p) => p.name).filter(Boolean).join(", ")
						: (job.place as any)?.name;
					if (!placeName) return null;
					return (
						<Text variant="muted" style={styles.place} numberOfLines={1}>
							{placeName}
						</Text>
					);
				})()}
				{job.description && (
					<RenderHTML
						html={job.description}
						numberOfLines={2}
						style={styles.description}
					/>
				)}

				<View
					surface="transparent"
					style={[styles.notice, { backgroundColor: colors.danger + "14" }]}
				>
					<Trash2 size={15} color={colors.danger} style={styles.noticeIcon} />
					<View surface="transparent" style={styles.noticeText}>
						<Text style={[styles.noticeLine, { color: colors.text }]}>
							{t("screens.employerPostJob.deletedJobs.deletedOn", {
								date: date(job.deletedAt),
							})}
						</Text>
						{job.deletedBy && (
							<Text style={[styles.noticeLine, { color: colors.text }]}>
								{t("screens.employerPostJob.deletedJobs.deletedBy", {
									name: job.deletedBy.name,
								})}
							</Text>
						)}
						<Text variant="muted" style={styles.noticeLine}>
							{t("screens.employerPostJob.deletedJobs.removedOn", {
								date: date(job.purgeAt),
							})}
						</Text>
					</View>
				</View>

				<View surface="transparent" style={styles.actions}>
					{job.canRestore !== false && (
						<Button
							onPress={onRestore}
							loading={restoring}
							disabled={busy}
							variant="outline"
							size="sm"
							icon={<Undo2 size={16} color={colors.primary} />}
							label={t("screens.employerPostJob.deletedJobs.restore")}
							textStyle={{ color: colors.primary }}
							style={[styles.restoreBtn, { borderColor: colors.primary }]}
						/>
					)}
					{job.canPurge && (
						<Button
							onPress={() => setConfirmVisible(true)}
							loading={purging}
							disabled={busy || restoring}
							variant="outline"
							size="sm"
							icon={<Trash2 size={16} color={colors.danger} />}
							label={t("screens.employerPostJob.deletedJobs.purge")}
							textStyle={{ color: colors.danger }}
							style={[styles.restoreBtn, { borderColor: colors.danger }]}
						/>
					)}
				</View>
			</View>

			<ConfirmModal
				visible={confirmVisible}
				title={t("screens.employerPostJob.deletedJobs.confirmPurge")}
				description={t(
					"screens.employerPostJob.deletedJobs.confirmPurgeDescription",
				)}
				confirmLabel={t("screens.employerPostJob.deletedJobs.purge")}
				variant="destructive"
				onConfirm={() => {
					setConfirmVisible(false);
					onPurge();
				}}
				onCancel={() => setConfirmVisible(false)}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	card: { borderRadius: 12, borderWidth: 1, overflow: "hidden" },
	accentBar: { height: 4 },
	body: { padding: 16, paddingTop: 20, gap: 8 },
	title: { fontSize: 18, fontWeight: "700" },
	place: { fontSize: 13 },
	description: { marginBottom: 4 },
	notice: {
		flexDirection: "row",
		gap: 8,
		padding: 10,
		borderRadius: 8,
		marginTop: 4,
	},
	noticeIcon: { marginTop: 2 },
	noticeText: { flex: 1, gap: 2 },
	noticeLine: { fontSize: 13, lineHeight: 18 },
	actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
	restoreBtn: { alignSelf: "flex-start" },
});
