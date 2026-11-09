import { useRouter } from "expo-router";
import {
	BookUser,
	CalendarDays,
	CalendarOff,
	CalendarPlus2,
	Copy,
	Eye,
	EyeOff,
	Globe,
	Lock,
	MoreVertical,
	ShieldAlert,
	Trash2,
	Users,
} from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity } from "react-native";
import Toast from "react-native-toast-message";
import DescriptionPreview from "@/components/description-preview";
import JobShareButton from "@/components/JobShareButton";
import { ConfirmModal } from "@/components/modals/Confirm";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobApi from "@/features/job/api/job.api";
import {
	refreshEmployerJobs,
	removeEmployerJob,
} from "@/features/job/employer-jobs.keys";
import type { JobItemEmployerType } from "@/features/job/types/job-list-employer.type";
import { ensureSellerTerms } from "@/features/seller-terms/seller-terms.store";
import { useTheme } from "@/hooks/contexts/theme.context";
import CardFlag from "./card-flag";

const JobCard = ({ job }: { job: JobItemEmployerType }) => {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const router = useRouter();
	const [confirmVisible, setConfirmVisible] = useState(false);
	const [isMenuOpen, setIsMenuOpen] = useState(false);
	const { auth } = useAuth().state;
	// Public is open to everyone, staff only is the narrower, so it stands out.
	const flagColor =
		job.visibility === "staff" ? colors.warning : colors.primary;
	// Only an explicit false: a server that does not say gets no icon.
	const noUpcomingShifts = job.hasUpcomingShifts === false;
	// Held for review, or hidden by an admin. Nothing for `ok` or a server that
	// does not send it.
	const moderation =
		job.moderationStatus === "flagged" || job.moderationStatus === "hidden"
			? job.moderationStatus
			: null;
	const moderationColor =
		moderation === "hidden" ? colors.danger : colors.warning;
	// The title and description keep clear of the corner buttons: the menu, and
	// the icons beside it when they are shown.
	const clearance =
		MENU_CLEARANCE +
		((job.visibility ? 1 : 0) +
			(noUpcomingShifts ? 1 : 0) +
			(moderation ? 1 : 0)) *
			FLAG_CLEARANCE;

	/** The copy being made, so a second tap while it is does not make another. */
	const [isDuplicating, setIsDuplicating] = useState(false);
	async function handleDuplicate() {
		if (!auth || isDuplicating) return;
		setIsDuplicating(true);
		const failed = () =>
			Toast.show({
				type: "error",
				text1: t("screens.employerPostJob.jobCard.duplicateFailed"),
			});
		try {
			// A copy is a new job: the seller commitment comes first. Put off
			// ("Để sau"), nothing is copied.
			if (!(await ensureSellerTerms())) return;
			const result = await JobApi.duplicate({
				id: job.id,
				token: auth.session.token,
			});
			if (result.ok) {
				// The copy is new to the list: read it again rather than build the row.
				await refreshEmployerJobs();
				Toast.show({
					type: "success",
					text1: t("screens.employerPostJob.jobCard.duplicated"),
				});
				// Restricted, or the commitment missing: already explained.
			} else if (!result.handled) failed();
		} catch {
			failed();
		} finally {
			setIsDuplicating(false);
		}
	}

	function handleDelete() {
		if (!auth) return;
		removeEmployerJob(job.id);
		JobApi.delete({ id: job.id, token: auth.session.token });
	}

	return (
		<View surface="background" style={styles.card}>
			{/* Transparent: the default background surface would paint white behind
          the trigger's rounded corners, over the card's own surface colour. */}
			<View surface="transparent" style={styles.menuAnchor}>
				{/* Icon only: who can see this job. Press it for what it means. Not shown
				 when the server did not say. */}
				{job.visibility && (
					<CardFlag
						color={flagColor}
						icon={
							job.visibility === "public" ? (
								<Globe size={18} color={flagColor} />
							) : (
								<Lock size={18} color={flagColor} />
							)
						}
						hint={t(
							job.visibility === "public"
								? "screens.employerPostJob.jobCard.visibilityPublicHint"
								: "screens.employerPostJob.jobCard.visibilityStaffHint",
						)}
					/>
				)}
				{/* Icon only: held for review, or hidden by an admin (with the note). */}
				{moderation && (
					<CardFlag
						color={moderationColor}
						icon={
							moderation === "hidden" ? (
								<EyeOff size={18} color={moderationColor} />
							) : (
								<ShieldAlert size={18} color={moderationColor} />
							)
						}
						hint={
							moderation === "hidden"
								? [
										t("moderation.hiddenHint"),
										job.moderationNote
											? t("moderation.note", { note: job.moderationNote })
											: null,
									]
										.filter(Boolean)
										.join(" ")
								: t("moderation.flaggedHint")
						}
					/>
				)}
				{/* Icon only: nothing left to apply to, so the job needs new shifts. */}
				{noUpcomingShifts && (
					<CardFlag
						color={colors.danger}
						icon={<CalendarOff size={18} color={colors.danger} />}
						hint={t("screens.employerPostJob.jobCard.noUpcomingShifts")}
					/>
				)}
				<Popover open={isMenuOpen} onOpenChange={(open) => setIsMenuOpen(open)}>
					<PopoverTrigger>
						<View
							surface="surface"
							style={[styles.menuTrigger, { borderColor: colors.border }]}
						>
							<MoreVertical size={18} color={colors.textMuted} />
						</View>
					</PopoverTrigger>

					<PopoverContent side="bottom" align="end" style={styles.menuPopover}>
						<JobShareButton
							jobId={job.id}
							onShare={() => setIsMenuOpen(false)}
						/>

						<TouchableOpacity
							onPress={() => {
								// Closed first: the popover is a Modal, so it floats over the
								// pushed screen instead of leaving with this one.
								setIsMenuOpen(false);
								router.push(`/employer/jobs/${job.id}/workers?from=job_card`);
							}}
							style={styles.menuItem}
							activeOpacity={0.7}
						>
							<BookUser size={16} color={colors.textMuted} />
							<Text variant="default" style={styles.menuItemNeutral}>
								{t("screens.employerPostJob.jobCard.workers")}
							</Text>
						</TouchableOpacity>

						<TouchableOpacity
							onPress={() => {
								setIsMenuOpen(false);
								void handleDuplicate();
							}}
							disabled={isDuplicating}
							style={[styles.menuItem, isDuplicating && styles.menuItemBusy]}
							activeOpacity={0.7}
						>
							<Copy size={16} color={colors.textMuted} />
							<Text variant="default" style={styles.menuItemNeutral}>
								{t("screens.employerPostJob.jobCard.duplicate")}
							</Text>
						</TouchableOpacity>

						<TouchableOpacity
							onPress={() => {
								setIsMenuOpen(false);
								setConfirmVisible(true);
							}}
							style={[styles.menuItem]}
							activeOpacity={0.7}
						>
							<Trash2 size={16} color={colors.danger} />
							<Text
								style={[styles.menuItemDestructive, { color: colors.danger }]}
							>
								{t("screens.employerPostJob.jobCard.deleteJob")}
							</Text>
						</TouchableOpacity>
					</PopoverContent>
				</Popover>
			</View>

			<View surface="transparent" style={[styles.body]}>
				{/* Title & Description: tap to view job detail */}
				<TouchableOpacity
					onPress={() => router.push(`/employer/jobs/${job.id}`)}
					activeOpacity={0.7}
					accessibilityRole="button"
				>
					{/* Title */}
					{job.title && (
						<Text
							variant="heading"
							style={[styles.title, { paddingRight: clearance }]}
							numberOfLines={2}
						>
							{job.title}
						</Text>
					)}

					{/* Description */}
					{job.description && (
						<DescriptionPreview
							html={job.description}
							// With no title above it, the description is the top line and
							// has to keep clear of the menu button in the corner too.
							style={[
								styles.description,
								!job.title && { paddingRight: clearance },
							]}
						/>
					)}
				</TouchableOpacity>

				{/* Action Buttons */}
				<View surface="transparent" style={styles.actions}>
					<View surface="transparent" style={styles.actionsRow}>
						<TouchableOpacity
							onPress={() => router.push(`/employer/jobs/${job.id}`)}
							style={[
								styles.iconBtn,
								{ backgroundColor: colors.primary + "15" },
							]}
							activeOpacity={0.7}
						>
							<Eye size={16} color={colors.primary} />
						</TouchableOpacity>

						<TouchableOpacity
							onPress={() => router.push(`/employer/jobs/${job.id}/add-shifts`)}
							style={[
								styles.iconBtn,
								{ backgroundColor: colors.primary + "15" },
							]}
							activeOpacity={0.7}
						>
							<CalendarPlus2 size={16} color={colors.primary} />
						</TouchableOpacity>

						<TouchableOpacity
							onPress={() => router.push(`/employer/jobs/${job.id}/shifts`)}
							style={[
								styles.iconBtn,
								styles.iconBtnFlex,
								{ backgroundColor: colors.primary + "15" },
							]}
							activeOpacity={0.7}
						>
							<View surface="transparent" style={styles.iconWithBadge}>
								<CalendarDays size={16} color={colors.primary} />
								{job.hasPendingShiftWorkers && (
									<View
										surface="transparent"
										style={[styles.redDot, { backgroundColor: colors.danger }]}
									/>
								)}
							</View>
							<Text style={[styles.iconBtnLabel, { color: colors.primary }]}>
								{t("screens.employerPostJob.jobCard.shifts")}
							</Text>
						</TouchableOpacity>

						{job.hasPendingShiftWorkers && (
							<TouchableOpacity
								// No pending-shifts route exists; this is the shift list
								// opened straight on its Pending tab.
								onPress={() =>
									router.push(`/employer/jobs/${job.id}/shifts?tab=pending`)
								}
								style={[
									styles.iconBtn,
									{ backgroundColor: colors.warning + "15" },
								]}
								activeOpacity={0.7}
							>
								<Users size={16} color={colors.warning} />
							</TouchableOpacity>
						)}
					</View>

					{job.hasPendingWorkers && (
						<TouchableOpacity
							// Straight to the pending applicants, not the full roster: this
							// button only appears because someone is waiting on a decision,
							// so the roster would land the employer on a list they then have
							// to filter down to the very people the button was about.
							onPress={() =>
								router.push(`/employer/jobs/${job.id}/workers/pending`)
							}
							style={[
								styles.candidatesBtn,
								{ backgroundColor: colors.primary + "15" },
							]}
							activeOpacity={0.7}
						>
							<Users size={16} color={colors.primary} />
							<Text
								style={[styles.candidatesBtnLabel, { color: colors.primary }]}
							>
								{t("screens.employerPostJob.jobCard.viewCandidates")}
							</Text>
							<View
								surface="transparent"
								style={[styles.badge, { backgroundColor: colors.danger }]}
							>
								<Text style={[styles.badgeText, { color: colors.background }]}>
									+
								</Text>
							</View>
						</TouchableOpacity>
					)}
				</View>
			</View>

			{/* Confirm Delete Modal */}
			<ConfirmModal
				visible={confirmVisible}
				title={t("screens.employerPostJob.jobCard.confirmDeleteJob")}
				description={t(
					"screens.employerPostJob.jobCard.confirmDeleteJobDescription",
				)}
				confirmLabel={t("screens.employerPostJob.jobCard.deleteJob")}
				variant="destructive"
				onConfirm={() => {
					setConfirmVisible(false);
					handleDelete();
				}}
				onCancel={() => setConfirmVisible(false)}
			/>
		</View>
	);
};

export default JobCard;

/** Room kept on the right of the top line for the 36px menu button and a gap. */
const MENU_CLEARANCE = 44;
/** Each icon beside the menu button is 36px wide with an 8px gap. */
const FLAG_CLEARANCE = 44;

const styles = StyleSheet.create({
	menuItemBusy: { opacity: 0.5 },
	card: {
		overflow: "hidden",
	},
	iconWithBadge: {
		position: "relative",
	},
	redDot: {
		position: "absolute",
		top: -3,
		right: -3,
		width: 7,
		height: 7,
		borderRadius: 4,
	},
	menuItemNeutral: {
		fontSize: 14,
		fontWeight: "500",
	},
	menuAnchor: {
		position: "absolute",
		top: 16,
		right: 16,
		zIndex: 10,
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	menuTrigger: {
		height: 36,
		width: 36,
		borderRadius: 8,
		borderWidth: 1,
		alignItems: "center",
		justifyContent: "center",
	},
	menuPopover: {
		width: 192,
		padding: 8,
		gap: 4,
	},
	menuItem: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 10,
		paddingVertical: 8,
		borderRadius: 6,
	},
	menuItemDestructive: {
		fontSize: 14,
		fontWeight: "500",
	},
	body: {
		padding: 16,
		paddingTop: 20,
	},
	title: {
		fontSize: 18,
		fontWeight: "700",
		marginBottom: 8,
		paddingRight: MENU_CLEARANCE,
	},
	description: {
		marginBottom: 12,
	},
	actions: {
		gap: 8,
	},
	actionsRow: {
		flexDirection: "row",
		gap: 8,
	},
	iconBtn: {
		height: 36,
		width: 36,
		borderRadius: 8,
		alignItems: "center",
		justifyContent: "center",
	},
	iconBtnFlex: {
		flex: 1,
		width: "auto",
		flexDirection: "row",
		gap: 6,
	},
	iconBtnLabel: {
		fontSize: 13,
		fontWeight: "500",
	},
	candidatesBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		borderRadius: 8,
		paddingHorizontal: 12,
		paddingVertical: 8,
	},
	candidatesBtnLabel: {
		flex: 1,
		fontSize: 13,
		fontWeight: "500",
	},
	badge: {
		height: 20,
		width: 20,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
	},
	badgeText: {
		fontSize: 11,
		fontWeight: "700",
	},
});
