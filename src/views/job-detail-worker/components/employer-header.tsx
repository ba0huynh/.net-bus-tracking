import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { Link, Stack } from "expo-router";
import * as Sharing from "expo-sharing";
import {
	BadgeCheck,
	MessageCircleMore,
	MoreVertical,
} from "lucide-react-native";
import { type RefObject, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ViewInstance } from "react-native";
import {
	ActivityIndicator,
	Platform,
	Pressable,
	Share,
	StyleSheet,
	TouchableOpacity,
	View,
} from "react-native";
import { captureRef } from "react-native-view-shot";
import { jobLink } from "@/common/functions/share-link";
import { IdVerificationStatusTypes } from "@/common/types/entity.type";
import ContactSheet from "@/components/contact-sheet";
import { ConfirmModal } from "@/components/modals/Confirm";
import ReportModal from "@/components/modals/Report";
import ShareModal from "@/components/modals/Share";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/font-text";
import Image from "@/components/ui/image";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeloton";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { updateWorkerJob } from "@/features/job/job-detail-worker.keys";
import type { JobSearchType } from "@/features/job-search/search.type";
import { isUserIdVerified } from "@/features/verification/verification-status";
import { useTheme } from "@/hooks/contexts/theme.context";
import UserService from "@/services/user.service";
import type { JobDetailWorkerType } from "../../../features/job/types/job-detail-worker.type";

type Employer = JobDetailWorkerType["employer"] | JobSearchType["employer"];

export function EmployerHeader({
	job,
	cardRef,
	contactOpen: externalContactOpen,
	onContactOpenChange,
}: {
	job: JobDetailWorkerType;
	cardRef: RefObject<ViewInstance | null>;
	contactOpen?: boolean;
	onContactOpenChange?: (open: boolean) => void;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const {
		state: { auth },
		showAuthModal,
	} = useAuth();
	const isOwnJob = auth?.user.id === job?.employer.id;
	const isMuted = job?.employer.isMuted ?? false;
	const isBlocked = job?.employer.isBlocked ?? false;
	const [isFollowing, setIsFollowing] = useState(false);
	const [showShareModal, setShowShareModal] = useState(false);
	const [isMuting, setIsMuting] = useState(false);
	const [internalContactOpen, setInternalContactOpen] = useState(false);
	const contactOpen = externalContactOpen !== undefined ? externalContactOpen : internalContactOpen;
	const setContactOpen = onContactOpenChange ?? setInternalContactOpen;
	const [isBlocking, setIsBlocking] = useState(false);
	const [showBlockConfirm, setShowBlockConfirm] = useState(false);
	const [showReportModal, setShowReportModal] = useState(false);
	const [isCapturing, setIsCapturing] = useState(false);
	const [isMenuOpen, setIsMenuOpen] = useState(false);
	const title = job?.title;
	const employer = job.employer;
	const handleShareLink = async () => {
		if (!job.id) return;
		const jobUrl = jobLink(job.id);
		await Share.share({ message: jobUrl, title: title || undefined });
	};
	const handleCaptureImage = async () => {
		if (!cardRef.current) return;
		setIsCapturing(true);
		const uri = await captureRef(cardRef, { format: "png", quality: 1 });
		if (await Sharing.isAvailableAsync()) {
			await Sharing.shareAsync(uri, {
				mimeType: "image/png",
				dialogTitle: title || undefined,
			});
		}
		setIsCapturing(false);
	};
	const handleCopyImageToClipboard = async () => {
		if (!cardRef.current) return;
		setIsCapturing(true);
		const base64 = await captureRef(cardRef, {
			format: "png",
			quality: 1,
			result: "base64",
		});
		await Clipboard.setImageAsync(base64);
		setIsCapturing(false);
	};
	return (
		<View>
			<View style={styles.employerInfo}>
				{job.employer ? (
					<>
						{/* `asChild` hands the child an `onPress`, so the child has to be
                something that takes one. These were plain Views and a bare
                Link's inline text, which is why the avatar did nothing at all
                when tapped. */}
						<Link asChild href={`/employers/${employer.id}`}>
							<Pressable style={styles.employerImageWrapper}>
								<Image style={styles.avatar} source={employer.image} />
								{isUserIdVerified(employer) && (
									<View
										style={[
											styles.verifiedBadge,
											{ backgroundColor: colors.background },
										]}
									>
										<BadgeCheck size={16} color={colors.primary} />
									</View>
								)}
							</Pressable>
						</Link>
						<View style={styles.employerDetails}>
							<Link asChild href={`/employers/${employer.id}`}>
								<Pressable hitSlop={6} style={styles.nameRow}>
									<Text
										style={[styles.employerName, { color: colors.text }]}
										numberOfLines={1}
									>
										{employer.name}
									</Text>
								</Pressable>
							</Link>
							<View style={styles.nameRow}>
								<Link asChild href={`/employers/${employer.id}`}>
									<Pressable hitSlop={6} style={styles.usernameLink}>
										<Text
											style={[styles.username, { color: colors.textMuted }]}
											numberOfLines={1}
										>
											@{employer.username}
										</Text>
									</Pressable>
								</Link>
							</View>
						</View>

						{/* Follow sits beside the menu rather than in a full-width row of
                its own: it is an aside on this screen, not the thing the
                worker came to do — that is the apply button at the bottom. */}
						<View style={styles.headerActions}>
							{job && !isOwnJob && (
								<Button
									onPress={async () => {
										if (!auth) return showAuthModal();
										setIsFollowing(true);
										await UserService.handleRelationship({
											token: auth!.session.token,
											userId: job.employer.id,
											isFollowing: !job.employer.isFollowing,
										});
										setIsFollowing(false);
									}}
									variant={job.employer.isFollowing ? "secondary" : "outline"}
									size="sm"
									loading={isFollowing}
									disabled={isFollowing}
									style={[
										styles.followButton,
										{
											borderColor: job.employer.isFollowing
												? colors.border
												: colors.primary + "55",
										},
									]}
									icon={
										<Ionicons
											name={job.employer.isFollowing ? "checkmark" : "add"}
											size={14}
											color={
												job.employer.isFollowing
													? colors.textMuted
													: colors.primary
											}
										/>
									}
									label={
										job.employer.isFollowing
											? t("screens.jobDetail.following")
											: t("screens.jobDetail.followForUpdates")
									}
									textStyle={[
										styles.followButtonText,
										{
											color: job.employer.isFollowing
												? colors.textMuted
												: colors.primary,
										},
									]}
								/>
							)}

							{/* Everything that is not "follow" lives behind this: share, and
                  for someone else's job the mute/block/report set that used to
                  take a row of its own. */}
							<Popover open={isMenuOpen} onOpenChange={setIsMenuOpen}>
								<PopoverTrigger>
									<View
										style={[styles.menuTrigger, { borderColor: colors.border }]}
									>
										<MoreVertical size={18} color={colors.textMuted} />
									</View>
								</PopoverTrigger>

								<PopoverContent
									side="bottom"
									align="end"
									style={styles.menuPopover}
								>
									<TouchableOpacity
										onPress={() => {
											// Closed first: the popover is a Modal, and a second one
											// opened underneath it would never be reachable.
											setIsMenuOpen(false);
											setShowShareModal(true);
										}}
										style={styles.menuItem}
										activeOpacity={0.7}
										disabled={isCapturing}
									>
										<Ionicons
											name="share-outline"
											size={16}
											color={colors.text}
										/>
										<Text
											style={[styles.menuItemLabel, { color: colors.text }]}
										>
											{t("screens.jobDetail.share")}
										</Text>
									</TouchableOpacity>

									{!isOwnJob && (
										<>
											{/* Mute is the one that acts in place: it has no dialog
                          of its own, so the menu stays open and the row itself
                          shows the new state. */}
											<TouchableOpacity
												onPress={async () => {
													if (!auth) {
														setIsMenuOpen(false);
														return showAuthModal();
													}
													if (isMuting) return;
													setIsMuting(true);
													await UserService.handleRelationship({
														token: auth.session.token,
														userId: job.employer.id,
														isMuted: !job.employer.isMuted,
													});
													setIsMuting(false);
												}}
												style={styles.menuItem}
												activeOpacity={0.7}
											>
												{isMuting ? (
													<ActivityIndicator
														size="small"
														color={colors.warning}
													/>
												) : (
													<Ionicons
														name={
															isMuted
																? "notifications-off"
																: "notifications-off-outline"
														}
														size={16}
														color={isMuted ? colors.warning : colors.text}
													/>
												)}
												<Text
													style={[
														styles.menuItemLabel,
														{ color: isMuted ? colors.warning : colors.text },
													]}
												>
													{t(
														isMuted
															? "screens.jobDetail.unmute"
															: "screens.jobDetail.mute",
													)}
												</Text>
											</TouchableOpacity>

											<TouchableOpacity
												onPress={() => {
													setIsMenuOpen(false);
													if (!auth) return showAuthModal();
													setShowBlockConfirm(true);
												}}
												style={styles.menuItem}
												activeOpacity={0.7}
												disabled={isBlocking}
											>
												<Ionicons
													name={isBlocked ? "ban" : "ban-outline"}
													size={16}
													color={colors.danger}
												/>
												<Text
													style={[
														styles.menuItemLabel,
														{ color: colors.danger },
													]}
												>
													{t(
														isBlocked
															? "screens.jobDetail.unblock"
															: "screens.jobDetail.block",
													)}
												</Text>
											</TouchableOpacity>

											<TouchableOpacity
												onPress={() => {
													setIsMenuOpen(false);
													if (!auth) return showAuthModal();
													setShowReportModal(true);
												}}
												style={styles.menuItem}
												activeOpacity={0.7}
											>
												<Ionicons
													name="flag-outline"
													size={16}
													color={colors.danger}
												/>
												<Text
													style={[
														styles.menuItemLabel,
														{ color: colors.danger },
													]}
												>
													{t("screens.jobDetail.report")}
												</Text>
											</TouchableOpacity>
										</>
									)}
								</PopoverContent>
							</Popover>
						</View>
					</>
				) : (
					<>
						<Skeleton
							width={48}
							height={48}
							style={{ borderRadius: 24, marginRight: 12 }}
						/>
						<View style={{ flex: 1, gap: 6 }}>
							<Skeleton width={140} height={16} />
							<Skeleton width={100} height={14} />
							<Skeleton width={120} height={12} />
						</View>
					</>
				)}
			</View>

			{/* The menu's dialogs. Leaving the job moved down beside the "you have
          applied" card — see LeaveJobButton. */}
			{job && !isOwnJob && (
				<>
					<ConfirmModal
						visible={showBlockConfirm}
						variant={isBlocked ? "default" : "destructive"}
						title={t(
							isBlocked
								? "screens.jobDetail.unblockEmployerTitle"
								: "screens.jobDetail.blockEmployerTitle",
						)}
						description={t(
							isBlocked
								? "screens.jobDetail.unblockEmployerDescription"
								: "screens.jobDetail.blockEmployerDescription",
						)}
						onConfirm={async () => {
							setShowBlockConfirm(false);
							setIsBlocking(true);
							await UserService.handleRelationship({
								token: auth!.session.token,
								userId: job.employer.id,
								isBlocked: !job.employer.isBlocked,
							});
							setIsBlocking(false);
						}}
						onCancel={() => setShowBlockConfirm(false)}
					/>

					{job.employer.id && (
						<ReportModal
							visible={showReportModal}
							onVisibleChange={setShowReportModal}
							reportUserId={job.employer.id}
							jobId={job.id}
							onSubmit={async (v) => {
								if (!v) return;
								const { isBlocked, isMuted } = v;
								updateWorkerJob(job.id, (j) => ({
									...j,
									employer: {
										...j.employer,
										isBlocked: isBlocked || j.employer.isBlocked,
										isMuted: isMuted || j.employer.isMuted,
									},
								}));
							}}
						/>
					)}
				</>
			)}
			{/* The one way to reach the employer, as the job search card's pill, in
          the page header opposite the back arrow. The sheet it opens shows the
          number (or says there is none) and offers call, copy, Zalo and chat.
          Not on their own job: there is nobody to contact but themselves. */}
			{job.employer?.id && !isOwnJob && (
				<Stack.Screen
					options={{
						headerRight: () => (
							<TouchableOpacity
								onPress={() => setContactOpen(true)}
								activeOpacity={0.7}
								accessibilityRole="button"
								style={[
									styles.contactPill,
									{ backgroundColor: colors.primarySubtle },
								]}
							>
								<MessageCircleMore size={14} color={colors.primary} />
								<Text
									style={[styles.contactPillText, { color: colors.primary }]}
								>
									{t("jobCard.contact")}
								</Text>
							</TouchableOpacity>
						),
					}}
				/>
			)}
			{job.employer?.id && (
				<ContactSheet
					visible={contactOpen}
					onDismiss={() => setContactOpen(false)}
					employerId={job.employer.id}
					contactNumber={job.contactNumber}
					allowDirectMessages={job.employer.allowDirectMessages}
				/>
			)}
			<ShareModal
				visible={showShareModal}
				onClose={() => setShowShareModal(false)}
				onShareLink={handleShareLink}
				onCaptureImage={handleCaptureImage}
				onCopyImage={handleCopyImageToClipboard}
				isCapturing={isCapturing}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	employerInfo: {
		flexDirection: "row",
		alignItems: "flex-start",
		marginBottom: 12,
	},
	avatar: {
		width: 48,
		height: 48,
		borderRadius: 24,
		marginRight: 12,
	},
	headerActions: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		alignSelf: "center", // vertically center within the row
		marginLeft: "auto", // pushes the pair to the far right
	},
	// The calendar header's icon button, at the follow pill's height.
	menuTrigger: {
		width: 34,
		height: 34,
		borderRadius: 12,
		borderWidth: 1,
		justifyContent: "center",
		alignItems: "center",
	},
	menuPopover: { width: 200, padding: 8, gap: 4 },
	menuItem: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		paddingHorizontal: 10,
		paddingVertical: 10,
		borderRadius: 6,
	},
	menuItemLabel: { fontSize: 14, fontWeight: "500" },
	// minWidth 0 lets a long handle truncate instead of running under the
	// follow pill beside it.
	employerDetails: { flex: 1, minWidth: 0, marginRight: 8 },
	nameRow: { flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 },
	usernameLink: { flexShrink: 1 },
	employerName: { fontSize: 16, fontWeight: "700" },
	username: { fontSize: 13, marginTop: 1 },
	// The job search card's contact pill (EmployerInfoSection), measure for measure.
	contactPill: {
		flexDirection: "row",
		alignItems: "center",
		alignSelf: "center",
		gap: 6,
		paddingHorizontal: 10,
		paddingVertical: 5,
		borderRadius: 999,
		// The web header puts it flush against the window edge otherwise.
		marginRight: Platform.OS === "web" ? 12 : 0,
	},
	contactPillText: { fontSize: 13, fontWeight: "600" },
	// Sized to the label instead of the row: the calendar's 34-tall pill chip,
	// level with the menu trigger it sits beside.
	followButton: {
		height: 34,
		paddingHorizontal: 12,
		borderRadius: 999,
		borderWidth: 1,
	},
	followButtonText: { fontWeight: "600", fontSize: 12 },
	employerImageWrapper: {
		position: "relative",
	},
	verifiedBadge: {
		position: "absolute",
		top: -2,
		right: 10,
		borderRadius: 99,
		padding: 1,
	},
});
