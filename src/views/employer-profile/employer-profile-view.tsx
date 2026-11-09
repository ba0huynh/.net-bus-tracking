import { router } from "expo-router";
import {
	AlertCircle,
	BadgeCheck,
	Ban,
	Bell,
	BellOff,
	BriefcaseBusiness,
	CalendarDays,
	ChevronLeft,
	ChevronRight,
	History,
	MessageCircleMore,
	MoreVertical,
	ShieldOff,
	Star,
	UserCheck,
	UserPlus,
	X,
} from "lucide-react-native";
import { type ReactNode, useState } from "react";
import {
	ActivityIndicator,
	FlatList,
	Pressable,
	RefreshControl,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BottomSheet from "@/components/bottom-sheet";
import { ConfirmModal } from "@/components/modals/Confirm";
import ReviewModal from "@/components/review-modal";
import LoadingScreen from "@/components/screens/Loading";
import Section from "@/components/section";
import StarRating from "@/components/star-rating";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import AdBanner from "@/features/ads/components/ad-banner";
import { useEmployerHistory } from "@/features/employer-profile/employer-profile.query";
import type { EmployerProfileType } from "@/features/employer-profile/employer-profile.type";
import type { ReviewType } from "@/features/review/review.type";
import { isUserIdVerified } from "@/features/verification/verification-status";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useResponsive from "@/hooks/responsive.hook";
import useTranslate from "@/hooks/translate.hook";
import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";
import { formatDate } from "@/services/date.service";
import useEmployerProfileView, {
	type WritableFlag,
} from "./employer-profile-view.hook";

type Profile = EmployerProfileType;

export default function EmployerProfileView() {
	const {
		profile,
		isLoading,
		notFound,
		isRefreshing,
		handleRefresh,
		isSignedIn,
		isOwner,
		isDeleted,
		isBlockedBy,
		isBlocked,
		canMessage,
		pendingFlag,
		handleToggleFollow,
		handleToggleMute,
		handleToggleBlock,
		showBlockConfirm,
		handleConfirmBlock,
		closeBlockConfirm,
		handleMessage,
		handleOpenJob,
		handleSeeAllReviews,
		handleSeeAllJobs,
		reviews,
		myReview,
		canReview,
		isReviewOpen,
		openReview,
		closeReview,
		isSubmittingReview,
		handleSubmitReview,
		showVerifyConfirm,
		closeVerifyConfirm,
	} = useEmployerProfileView();
	const { t } = useTranslate("view:employerProfile.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();

	if (isLoading) return <LoadingScreen />;
	if (notFound || !profile) return <EmployerNotFound />;

	const { employer, jobPosts, myHistory } = profile;

	return (
		<View style={styles.container}>
			<ScrollView
				contentContainerStyle={[
					styles.content,
					{
						paddingTop: isDesktop ? 16 : 16 + (isIOS ? 0 : insets.top),
						paddingBottom: insets.bottom + 16,
					},
				]}
				refreshControl={
					<RefreshControl
						refreshing={isRefreshing}
						onRefresh={handleRefresh}
						tintColor={colors.primary}
						colors={[colors.primary]}
					/>
				}
			>
				<View surface="transparent" style={styles.wideWrap}>
					{isDesktop && (
						<View surface="transparent" style={styles.desktopTopBar}>
							<Pressable
								onPress={() => goBackOrHome()}
								accessibilityRole="button"
								accessibilityLabel={t("common.back", {
									defaultValue: "Quay lại",
								})}
								style={styles.backBtn}
							>
								<ChevronLeft size={24} color={colors.primary} />
							</Pressable>
						</View>
					)}
					<EmployerHeaderCard
						profile={profile}
						isOwner={isOwner}
						isDeleted={isDeleted}
						isSignedIn={isSignedIn}
						canMessage={canMessage}
						pendingFlag={pendingFlag}
						onToggleFollow={handleToggleFollow}
						onToggleMute={handleToggleMute}
						onToggleBlock={handleToggleBlock}
						onMessage={handleMessage}
					/>

					{/* A gone account gets a tombstone, not an apply flow */}
					{isDeleted && <Notice tone={colors.danger} text={t("deleted")} />}
					{isBlockedBy && !isDeleted && (
						<Notice tone={colors.danger} text={t("blockedBy")} />
					)}
					{/* The viewer's own block — unlike isBlockedBy, theirs to undo */}
					{isBlocked && !isDeleted && !isBlockedBy && (
						<Notice tone={colors.warning} text={t("blocked")} />
					)}

					{!isSignedIn && (
						<Notice tone={colors.primary} text={t("signedOut")} />
					)}

					<MyHistorySection
						employerId={employer.id}
						myHistory={myHistory}
						onOpenJob={handleOpenJob}
					/>
					<ReviewsSection
						reviews={reviews}
						myReviewerId={myReview?.reviewer.id ?? null}
						canReview={canReview}
						onReview={openReview}
						onSeeAllReviews={handleSeeAllReviews}
					/>
					<JobPostsSection
						jobPosts={jobPosts}
						onOpenJob={handleOpenJob}
						onSeeAllJobs={handleSeeAllJobs}
					/>
					{/* Last, below the job posts and everything else a worker reads
                    before deciding. The list's 24px gap keeps it off the last
                    job card; full width, since the content has side padding. */}
					<AdBanner style={styles.ad} />
				</View>
			</ScrollView>

			{/* Mounted only while open, so the fields seed from the review the
                store currently holds rather than a stale first render */}
			{isReviewOpen && (
				<ReviewModal
					visible
					subjectName={employer.name}
					initialRating={myReview?.rating ?? null}
					initialComment={myReview?.comment ?? null}
					isSubmitting={isSubmittingReview}
					onSubmit={handleSubmitReview}
					onClose={closeReview}
				/>
			)}

			{/* Reviewing needs an identity-verified account */}
			<ConfirmModal
				visible={showVerifyConfirm}
				title={t("translation:screens.userProfile.verifyIdTitle")}
				description={t("translation:screens.userProfile.verifyIdDescription")}
				confirmLabel={t("translation:screens.userProfile.verifyIdConfirm")}
				cancelLabel={t("translation:common.cancel")}
				onConfirm={() => {
					closeVerifyConfirm();
					router.push("/verification");
				}}
				onCancel={closeVerifyConfirm}
			/>

			{/* Blocking is the one relationship change worth confirming */}
			<ConfirmModal
				visible={showBlockConfirm}
				variant="destructive"
				title={t("blockConfirmTitle", { name: employer.name })}
				description={t("blockConfirmDescription")}
				confirmLabel={t("block")}
				cancelLabel={t("translation:common.cancel")}
				onConfirm={handleConfirmBlock}
				onCancel={closeBlockConfirm}
			/>
		</View>
	);
}

// ─── Header ──────────────────────────────────────────────────────────────────

interface EmployerHeaderCardProps {
	profile: Profile;
	isOwner: boolean;
	isDeleted: boolean;
	isSignedIn: boolean;
	canMessage: boolean;
	pendingFlag: WritableFlag | null;
	onToggleFollow: () => void;
	onToggleMute: () => void;
	onToggleBlock: () => void;
	onMessage: () => void;
}

function EmployerHeaderCard({
	profile,
	isOwner,
	isDeleted,
	isSignedIn,
	canMessage,
	pendingFlag,
	onToggleFollow,
	onToggleMute,
	onToggleBlock,
	onMessage,
}: EmployerHeaderCardProps) {
	const { employer, rating, jobPosts, relationship } = profile;
	const { t } = useTranslate("view:employerProfile.");
	const { colors } = useTheme();
	const [isMenuOpen, setIsMenuOpen] = useState(false);
	// "Have they actually run work", not just listed it.
	const totalShifts = jobPosts.reduce((sum, job) => sum + job.shiftCount, 0);

	return (
		<View surface="background" style={styles.headerCard}>
			<View surface="transparent" style={styles.headerRow}>
				<View surface="transparent" style={styles.avatarWrapper}>
					<Image source={employer.image} style={styles.avatar} />
					{isUserIdVerified(employer) && (
						<View
							surface="transparent"
							style={[
								styles.avatarVerifiedBadge,
								{ backgroundColor: colors.background },
							]}
						>
							<BadgeCheck size={18} color={colors.primary} />
						</View>
					)}
				</View>
				<View surface="transparent" style={styles.headerText}>
					<View surface="transparent" style={styles.nameRow}>
						<Text variant="subheading" style={styles.name} numberOfLines={1}>
							{employer.name}
						</Text>
					</View>
					<Text variant="muted" style={styles.username} numberOfLines={1}>
						@{employer.displayUsername}
					</Text>
				</View>

				{!isOwner && !isDeleted && (
					<View surface="transparent" style={styles.headerActions}>
						{/* Message (Icon only) */}
						{canMessage && (
							<TouchableOpacity
								style={[styles.headerIconBtn, { borderColor: colors.border }]}
								onPress={onMessage}
								activeOpacity={0.7}
								accessibilityRole="button"
								accessibilityLabel={t("message")}
							>
								<MessageCircleMore size={18} color={colors.primary} />
							</TouchableOpacity>
						)}

						{/* Follow (Icon only) */}
						<TouchableOpacity
							style={[
								styles.headerIconBtn,
								relationship?.isFollowing
									? {
											backgroundColor: colors.primarySubtle,
											borderColor: colors.primary,
										}
									: { borderColor: colors.border },
							]}
							onPress={onToggleFollow}
							activeOpacity={0.7}
							disabled={pendingFlag === "isFollowing"}
							accessibilityRole="button"
							accessibilityLabel={t(
								relationship?.isFollowing ? "unfollow" : "follow",
							)}
						>
							{pendingFlag === "isFollowing" ? (
								<ActivityIndicator size="small" color={colors.primary} />
							) : relationship?.isFollowing ? (
								<UserCheck size={18} color={colors.primary} />
							) : (
								<UserPlus size={18} color={colors.primary} />
							)}
						</TouchableOpacity>

						{/* Mute & Block Popover */}
						{isSignedIn && (
							<Popover open={isMenuOpen} onOpenChange={setIsMenuOpen}>
								<PopoverTrigger accessibilityLabel="Tùy chọn">
									<View
										style={[
											styles.headerIconBtn,
											{ borderColor: colors.border },
										]}
									>
										<MoreVertical size={18} color={colors.textMuted} />
									</View>
								</PopoverTrigger>

								<PopoverContent
									side="bottom"
									align="end"
									style={styles.popoverMenu}
								>
									<TouchableOpacity
										style={styles.popoverMenuItem}
										onPress={() => {
											setIsMenuOpen(false);
											onToggleMute();
										}}
										activeOpacity={0.7}
									>
										{relationship?.isMuted ? (
											<Bell size={16} color={colors.text} />
										) : (
											<BellOff size={16} color={colors.text} />
										)}
										<Text
											style={[styles.popoverMenuLabel, { color: colors.text }]}
										>
											{t(relationship?.isMuted ? "unmute" : "mute")}
										</Text>
									</TouchableOpacity>

									<TouchableOpacity
										style={styles.popoverMenuItem}
										onPress={() => {
											setIsMenuOpen(false);
											onToggleBlock();
										}}
										activeOpacity={0.7}
									>
										{relationship?.isBlocked ? (
											<ShieldOff size={16} color={colors.danger} />
										) : (
											<Ban size={16} color={colors.danger} />
										)}
										<Text
											style={[
												styles.popoverMenuLabel,
												{ color: colors.danger },
											]}
										>
											{t(relationship?.isBlocked ? "unblock" : "block")}
										</Text>
									</TouchableOpacity>
								</PopoverContent>
							</Popover>
						)}
					</View>
				)}
			</View>

			<View surface="transparent" style={styles.headerMeta}>
				{rating.count > 0 ? (
					<View surface="transparent" style={styles.ratingRow}>
						<StarRating rating={Math.round(rating.average ?? 0)} size={13} />
						<Text style={styles.ratingValue}>{rating.average?.toFixed(1)}</Text>
						<Text variant="caption">
							{t("reviewCount", { count: rating.count })}
						</Text>
					</View>
				) : (
					// Null average, not zero: unrated is not badly rated.
					<Text variant="caption">{t("noReviews")}</Text>
				)}
			</View>

			<View surface="transparent" style={styles.trustRow}>
				<Stat
					icon={<BriefcaseBusiness size={14} color={colors.primary} />}
					label={t("jobsPosted", { count: jobPosts.length })}
				/>
				<Stat
					icon={<CalendarDays size={14} color={colors.primary} />}
					label={t("shiftsRun", { count: totalShifts })}
				/>
			</View>
		</View>
	);
}

// ─── Sections ────────────────────────────────────────────────────────────────

function MyHistorySection({
	employerId,
	myHistory,
	onOpenJob,
}: {
	employerId: string;
	myHistory: Profile["myHistory"];
	onOpenJob: (jobId: string) => void;
}) {
	const { t } = useTranslate("view:employerProfile.");
	const { colors } = useTheme();
	const [open, setOpen] = useState(false);
	const history = useEmployerHistory(employerId, open);
	const jobs = history.data?.pages.flatMap((page) => page.jobs) ?? [];
	// Null signed out, and an empty record is nothing to show.
	if (!myHistory || myHistory.jobsJoined === 0) return null;

	return (
		<>
			<TouchableOpacity
				style={styles.historyTrigger}
				onPress={() => setOpen(true)}
				activeOpacity={0.7}
				accessibilityRole="button"
				accessibilityLabel={t("yourHistory")}
			>
				<History size={20} color={colors.text} />
				<View surface="transparent" style={styles.historyTriggerText}>
					<Text style={styles.historyTitle}>{t("yourHistory")}</Text>
					<Text variant="muted" style={styles.sectionHint}>
						{t("yourHistorySummary", {
							jobs: myHistory.jobsJoined,
							shifts: myHistory.shiftsWorked,
						})}
					</Text>
				</View>
				<ChevronRight size={20} color={colors.textMuted} />
			</TouchableOpacity>

			<BottomSheet visible={open} onDismiss={() => setOpen(false)}>
				<View surface="background" style={styles.historySheet}>
					<View surface="transparent" style={styles.historySheetHeader}>
						<View surface="transparent" style={styles.historySheetHeading}>
							<Text variant="subheading">{t("yourHistory")}</Text>
							<Text variant="muted" style={styles.sectionHint}>
								{t("yourHistorySummary", {
									jobs: myHistory.jobsJoined,
									shifts: myHistory.shiftsWorked,
								})}
							</Text>
						</View>
						<Pressable
							onPress={() => setOpen(false)}
							style={styles.historyClose}
							accessibilityRole="button"
							accessibilityLabel={t("common:close")}
						>
							<X size={20} color={colors.text} />
						</Pressable>
					</View>

					{history.isPending ? (
						<View surface="transparent" style={styles.historyState}>
							<ActivityIndicator color={colors.primary} />
						</View>
					) : history.isError ? (
						<View surface="transparent" style={styles.historyState}>
							<Text variant="muted">{t("historyLoadError")}</Text>
							<Button
								variant="outline"
								size="sm"
								label={t("historyRetry")}
								onPress={() => history.refetch()}
							/>
						</View>
					) : (
						<FlatList
							data={jobs}
							keyExtractor={(job) => job.id}
							renderItem={({ item }) => (
								<JobRow
									title={item.title}
									subtitle={t("shiftsWorked", {
										count: item.shiftsWorked,
									})}
									onPress={() => {
										setOpen(false);
										onOpenJob(item.id);
									}}
								/>
							)}
							onEndReached={() => {
								if (history.hasNextPage && !history.isFetchingNextPage) {
									history.fetchNextPage();
								}
							}}
							onEndReachedThreshold={0.4}
							style={styles.historyList}
							contentContainerStyle={styles.historyListContent}
							ItemSeparatorComponent={() => (
								<View
									surface="transparent"
									style={[
										styles.historySeparator,
										{ borderColor: colors.border },
									]}
								/>
							)}
							ListFooterComponent={
								history.isFetchingNextPage ? (
									<ActivityIndicator
										color={colors.primary}
										style={styles.historyFooter}
									/>
								) : undefined
							}
						/>
					)}
				</View>
			</BottomSheet>
		</>
	);
}

function ReviewsSection({
	reviews,
	myReviewerId,
	canReview,
	onReview,
	onSeeAllReviews,
}: {
	reviews: ReviewType[];
	/** Set when the viewer has already reviewed this employer. */
	myReviewerId: string | null;
	canReview: boolean;
	onReview: () => void;
	onSeeAllReviews: () => void;
}) {
	const { t } = useTranslate("view:employerProfile.");
	const { colors } = useTheme();
	const previewReviews = reviews.slice(0, 3);

	return (
		<Section title={t("reviews")} Icon={Star}>
			{/* Offered even with no reviews yet — that is when the first one
                matters most — but never for a gone or blocking account */}
			<View surface="transparent" style={styles.reviewAction}>
				{canReview && (
					<Button
						onPress={onReview}
						variant="outline"
						size="sm"
						label={t(myReviewerId ? "review.edit" : "review.leave")}
					/>
				)}
				{/* The profile carries a highlight of the list; the full one,
                    plus what they have written about others, lives on its own
                    page. */}
				<Button
					onPress={onSeeAllReviews}
					variant="ghost"
					size="sm"
					label={t("view:reviewList.seeAll")}
				/>
			</View>
			<View surface="transparent" style={styles.reviewsWrapper}>
				{reviews.length === 0 && (
					<Text variant="muted" style={styles.emptyText}>
						{t("noReviews")}
					</Text>
				)}
				{previewReviews.map((review, index) => (
					<View
						key={review.reviewer.id ?? index}
						surface="transparent"
						style={[
							styles.review,
							index > 0 && {
								borderTopWidth: StyleSheet.hairlineWidth,
								borderTopColor: colors.border,
								paddingTop: 12,
							},
						]}
					>
						<View surface="transparent" style={styles.reviewHead}>
							<Image
								source={review.reviewer.image}
								style={styles.reviewAvatar}
							/>
							<Text style={styles.reviewName} numberOfLines={1}>
								{review.reviewer.id === myReviewerId
									? t("review.yours")
									: review.reviewer.name}
							</Text>
							<StarRating rating={review.rating} size={12} />
						</View>
						{!!review.comment && (
							<Text variant="muted" style={styles.reviewComment}>
								{review.comment}
							</Text>
						)}
					</View>
				))}
			</View>
		</Section>
	);
}

function JobPostsSection({
	jobPosts,
	onOpenJob,
	onSeeAllJobs,
}: {
	jobPosts: Profile["jobPosts"];
	onOpenJob: (jobId: string) => void;
	onSeeAllJobs: () => void;
}) {
	const { t } = useTranslate("view:employerProfile.");
	const previewJobs = jobPosts.slice(0, 3);

	return (
		<Section title={t("theirJobs")} Icon={BriefcaseBusiness}>
			<View surface="transparent" style={styles.jobList}>
				{jobPosts.length === 0 && (
					<Text variant="muted" style={styles.emptyText}>
						{t("noJobs")}
					</Text>
				)}
				{previewJobs.map((job) => (
					<JobRow
						key={job.id}
						title={job.title}
						subtitle={[
							formatDate({ date: job.createdAt, template: "date" }),
							t("shiftCount", { count: job.shiftCount }),
						].join(" · ")}
						onPress={() => onOpenJob(job.id)}
					/>
				))}
			</View>
			{jobPosts.length > 0 && (
				<Button
					onPress={onSeeAllJobs}
					variant="outline"
					size="sm"
					label={t("seeAllJobs")}
				/>
			)}
		</Section>
	);
}

// ─── Building blocks ─────────────────────────────────────────────────────────

function JobRow({
	title,
	subtitle,
	onPress,
}: {
	title: string | null;
	subtitle: string;
	onPress: () => void;
}) {
	const { t } = useTranslate("view:employerProfile.");
	return (
		<TouchableOpacity
			style={styles.jobRow}
			onPress={onPress}
			activeOpacity={0.7}
		>
			<View surface="transparent" style={styles.jobRowText}>
				{/* Jobs can be created untitled */}
				<Text style={styles.jobTitle} numberOfLines={1}>
					{title || t("untitledJob")}
				</Text>
				<Text variant="caption">{subtitle}</Text>
			</View>
		</TouchableOpacity>
	);
}

function Stat({ icon, label }: { icon: ReactNode; label: string }) {
	return (
		<View surface="transparent" style={styles.stat}>
			{icon}
			<Text variant="caption" style={styles.statText}>
				{label}
			</Text>
		</View>
	);
}

function Notice({ tone, text }: { tone: string; text: string }) {
	return (
		<View
			surface="transparent"
			style={[styles.notice, { backgroundColor: `${tone}18` }]}
		>
			<Text variant="caption" style={[styles.noticeText, { color: tone }]}>
				{text}
			</Text>
		</View>
	);
}

function EmployerNotFound() {
	const { t } = useTranslate("view:employerProfile.");
	const { colors } = useTheme();
	const { isDesktop } = useResponsive();
	return (
		<View style={styles.centered}>
			<View surface="transparent" style={styles.wideWrap}>
				{isDesktop && (
					<View surface="transparent" style={styles.desktopTopBar}>
						<Pressable
							onPress={() => goBackOrHome()}
							accessibilityRole="button"
							accessibilityLabel={t("common.back", {
								defaultValue: "Quay lại",
							})}
							style={styles.backBtn}
						>
							<ChevronLeft size={24} color={colors.primary} />
						</Pressable>
					</View>
				)}
				<View surface="transparent" style={styles.notFoundInner}>
					<AlertCircle size={32} color={colors.textMuted} />
					<Text variant="subheading">{t("notFound")}</Text>
					<Text variant="muted" style={styles.centeredHint}>
						{t("notFoundHint")}
					</Text>
				</View>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	content: { paddingHorizontal: 16, gap: 24 },
	wideWrap: {
		width: "100%",
		maxWidth: 760,
		alignSelf: "center",
		gap: 24,
	},
	desktopTopBar: {
		flexDirection: "row",
		alignItems: "center",
		paddingTop: 8,
		paddingBottom: 4,
	},
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
	},
	notFoundInner: {
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		paddingVertical: 40,
	},
	ad: { marginHorizontal: -16 },

	centered: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		padding: 32,
	},
	centeredHint: { textAlign: "center" },

	headerCard: {
		width: "100%",
		padding: 16,
		gap: 12,
	},
	headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
	avatarWrapper: { position: "relative" },
	avatarVerifiedBadge: {
		position: "absolute",
		top: -2,
		right: -2,
		borderRadius: 99,
		padding: 1,
	},
	avatar: { width: 56, height: 56, borderRadius: 28 },
	headerText: { flex: 1, gap: 2 },
	nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
	name: { fontSize: 18 },
	username: { fontSize: 13 },
	headerMeta: { flexDirection: "row", alignItems: "center", gap: 12 },
	ratingRow: { flexDirection: "row", alignItems: "center", gap: 6 },
	ratingValue: { fontSize: 13, fontWeight: "700" },
	trustRow: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
	stat: { flexDirection: "row", alignItems: "center", gap: 6 },
	statText: { fontSize: 12 },

	headerActions: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		marginLeft: "auto",
	},
	headerIconBtn: {
		width: 36,
		height: 36,
		borderRadius: 18,
		borderWidth: 1,
		alignItems: "center",
		justifyContent: "center",
	},
	popoverMenu: {
		width: 160,
		padding: 4,
		borderRadius: 12,
		borderWidth: 1,
		gap: 2,
	},
	popoverMenuItem: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		paddingVertical: 10,
		paddingHorizontal: 12,
		borderRadius: 8,
	},
	popoverMenuLabel: {
		fontSize: 14,
		fontWeight: "500",
	},

	notice: { borderRadius: 12, padding: 12 },
	noticeText: { fontSize: 13, lineHeight: 18 },

	sectionHint: { fontSize: 13 },
	historyTrigger: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 12,
	},
	historyTriggerText: { flex: 1, gap: 3 },
	historyTitle: { fontSize: 16, fontWeight: "500" },
	historySheet: { maxHeight: 560 },
	historySheetHeader: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 12,
		paddingHorizontal: 20,
		paddingTop: 12,
		paddingBottom: 16,
	},
	historySheetHeading: { flex: 1, gap: 4 },
	historyClose: {
		width: 36,
		height: 36,
		borderRadius: 18,
		alignItems: "center",
		justifyContent: "center",
	},
	historyState: {
		minHeight: 160,
		alignItems: "center",
		justifyContent: "center",
		gap: 12,
		padding: 24,
	},
	historyList: { maxHeight: 440 },
	historyListContent: { paddingHorizontal: 20, paddingBottom: 16 },
	historySeparator: { borderTopWidth: StyleSheet.hairlineWidth },
	historyFooter: { paddingVertical: 16 },
	emptyText: { paddingVertical: 12, fontSize: 14 },

	reviewsWrapper: { width: "100%" },
	reviewAction: {
		flexDirection: "row",
		alignItems: "center",
		flexWrap: "wrap",
		gap: 8,
	},
	review: { paddingVertical: 10, gap: 6 },
	reviewHead: { flexDirection: "row", alignItems: "center", gap: 8 },
	reviewAvatar: { width: 28, height: 28, borderRadius: 14 },
	reviewName: { flex: 1, fontSize: 14, fontWeight: "500" },
	reviewComment: { fontSize: 13, lineHeight: 18 },

	jobRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 12,
	},
	jobList: { width: "100%", paddingLeft: 14 },
	jobRowText: { flex: 1, gap: 2 },
	jobTitle: { fontSize: 15, fontWeight: "500" },
});
