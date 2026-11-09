import { Link, router, useLocalSearchParams } from "expo-router";
import {
	AlertCircle,
	BriefcaseBusiness,
	CalendarClock,
	ChevronRight,
	ClipboardList,
	CreditCard,
	ExternalLink,
	FileText,
	History,
	LogIn,
	LogOut,
	MapPin,
	Megaphone,
	MessageCircleMore,
	MessageCircleOff,
	QrCode,
	ShieldCheck,
	Star,
	Video,
} from "lucide-react-native";
import { type ReactNode, useState } from "react";
import {
	Linking,
	RefreshControl,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { isUsableCoordinate } from "@/common/constants/map";
import { JobUserStatusTypes } from "@/common/types/entity.type";
import FieldFilesView from "@/components/field-files-view";
import { ConfirmModal } from "@/components/modals/Confirm";
import ReportThread from "@/components/report-thread";
import ReviewModal from "@/components/review-modal";
import LoadingScreen from "@/components/screens/Loading";
import Section from "@/components/section";
import StarRating from "@/components/star-rating";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import VideoPreviewModal from "@/components/video-preview-modal";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { fetchDefaultBankAccount } from "@/features/bank-account/bank-account.keys";
import type { WorkerProfileEmployerType } from "@/features/job/types/worker-profile-employer.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import { formatDate } from "@/services/date.service";
import VietQrService from "@/services/vietqr.service";
import BankQrModal from "./components/bank-qr-modal";
import GroupsSection from "./components/groups-section";
import IdCardSection from "./components/id-card-section";
import ReportLocationModal, {
	openExternalMapApp,
} from "./components/report-location-modal";
import WorkerFieldsSection from "./components/worker-fields-section";
import useWorkerProfileEmployerView from "./worker-profile-employer-view.hook";

type Profile = WorkerProfileEmployerType;

export default function WorkerProfileEmployerView() {
	const {
		jobId,
		workerId,
		refetchProfile,
		profile,
		isLoading,
		hasFailed,
		isRefreshing,
		handleRefresh,
		action,
		handleApprove,
		handleReject,
		handleMessage,
		handleSeeAllReviews,
		myReview,
		canReview,
		isReviewOpen,
		openReview,
		closeReview,
		isSubmittingReview,
		handleSubmitReview,
		showVerifyConfirm,
		closeVerifyConfirm,
	} = useWorkerProfileEmployerView();
	const { t } = useTranslate("view:workerProfile.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();

	if (isLoading) return <LoadingScreen />;
	if (hasFailed || !profile) return <ProfileUnavailable />;

	const { worker, application } = profile;
	const isPending = application.status === JobUserStatusTypes.Pending;

	return (
		<View style={styles.container}>
			<ScrollView
				contentContainerStyle={[
					styles.content,
					{
						// iOS gets the stack header from the jobs layout.
						paddingTop: 16 + (isIOS ? 0 : insets.top),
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
				<ProfileHeader profile={profile} onMessage={handleMessage} />

				{/* Only a pending application still has a decision to make */}
				{isPending && (
					<View surface="transparent" style={styles.actions}>
						<Button
							onPress={handleReject}
							variant="outline"
							style={[styles.actionBtn, { borderColor: colors.danger }]}
							textStyle={{ color: colors.danger }}
							loading={action === "reject"}
							disabled={!!action}
							label={t("translation:screens.workerDetails.reject")}
						/>
						<Button
							onPress={handleApprove}
							style={styles.actionBtn}
							loading={action === "approve"}
							disabled={!!action}
							label={t("translation:screens.workerDetails.confirm")}
						/>
					</View>
				)}

				<ThisJobSection profile={profile} />
				<ThisShiftSection profile={profile} />
				<IdCardSection
					consented={profile.application.consentedToIdVisibility}
					idCard={profile.idCard}
				/>
				<WorkerFieldsSection
					jobId={jobId}
					workerId={workerId}
					fields={profile.fields}
					onSaved={refetchProfile}
				/>
				<FormSection form={profile.form} />
				<HistoryLink profile={profile} />
				<ReviewsSection
					reviews={profile.reviews}
					myReviewerId={myReview?.reviewer.id ?? null}
					canReview={canReview}
					onReview={openReview}
					onSeeAllReviews={handleSeeAllReviews}
				/>
				<PayoutSection
					bankAccount={profile.bankAccount}
					workerName={worker.name}
				/>
				<GroupsSection
					groups={profile.groups}
					workerId={workerId}
					workerName={worker.name}
					onChanged={refetchProfile}
				/>
			</ScrollView>

			{/* Mounted only while open, so the fields seed from the review the
                profile currently holds rather than a stale first render */}
			{isReviewOpen && (
				<ReviewModal
					visible
					subjectName={worker.name}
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
		</View>
	);
}

// ─── Header ──────────────────────────────────────────────────────────────────

function ProfileHeader({
	profile,
	onMessage,
}: {
	profile: Profile;
	onMessage: () => void;
}) {
	const { worker, reviews, application } = profile;
	const { t } = useTranslate("view:workerProfile.");
	const { colors } = useTheme();
	const age = ageFrom(worker.birthDate);
	const isJoined = application.status === JobUserStatusTypes.Joined;
	const meta = [
		age !== null ? t("yearsOld", { count: age }) : null,
		worker.gender ? t(`gender.${worker.gender}`) : null,
	].filter(Boolean);

	return (
		<View
			surface="surface"
			style={[styles.headerCard, { borderColor: colors.border }]}
		>
			<Link href={`/user/${worker.username}`} asChild>
				<View surface="transparent" style={styles.headerRow}>
					<Image source={worker.image} style={styles.avatar} />
					<View surface="transparent" style={styles.headerText}>
						<View surface="transparent" style={styles.nameRow}>
							<Text variant="subheading" style={styles.name} numberOfLines={1}>
								{worker.name}
							</Text>
							{worker.isVerified && (
								<ShieldCheck size={16} color={colors.success} />
							)}
						</View>
						<Text variant="muted" style={styles.username} numberOfLines={1}>
							@{worker.displayUsername}
						</Text>
						{meta.length > 0 && (
							<Text variant="caption">{meta.join(" · ")}</Text>
						)}
					</View>
				</View>
			</Link>

			<View surface="transparent" style={styles.headerBadges}>
				<Badge
					label={
						application.status
							? t(
									`translation:screens.workerDetails.status.${application.status}`,
								)
							: t("statusInvited")
					}
					color={isJoined ? colors.success : colors.warning}
				/>
				{reviews.count > 0 ? (
					<View surface="transparent" style={styles.ratingRow}>
						<Star size={14} color={colors.warning} />
						<Text style={styles.ratingValue}>
							{reviews.average?.toFixed(1)}
						</Text>
						<Text variant="caption">
							{t("reviewCount", { count: reviews.count })}
						</Text>
					</View>
				) : (
					// Null average, not zero: an unreviewed worker is not a bad one.
					<Text variant="caption">{t("noReviews")}</Text>
				)}
			</View>

			{/* Pinned to the card's corner rather than sitting in the column:
                it is a shortcut, not one of the decisions this screen is for.
                Outside the Link, or tapping it would open the user page. Gated
                the way the job search card gates it — a worker who turned
                direct messages off cannot be written to. */}
			{worker.allowDirectMessages ? (
				<TouchableOpacity
					onPress={onMessage}
					activeOpacity={0.7}
					accessibilityRole="button"
					accessibilityLabel={t("message")}
					style={[
						styles.messageBtn,
						{ borderColor: colors.border, backgroundColor: colors.background },
					]}
				>
					<MessageCircleMore size={18} color={colors.primary} />
				</TouchableOpacity>
			) : (
				<View
					surface="transparent"
					accessibilityLabel={t("dmDisabled")}
					style={[styles.messageBtn, { borderColor: colors.border }]}
				>
					<MessageCircleOff size={18} color={colors.textMuted} />
				</View>
			)}
		</View>
	);
}

// ─── Sections ────────────────────────────────────────────────────────────────

function ThisJobSection({ profile }: { profile: Profile }) {
	const { t } = useTranslate("view:workerProfile.");
	const { application } = profile;
	return (
		<Section title={t("thisJob")} Icon={BriefcaseBusiness}>
			<Card>
				<InfoRow
					label={t("idConsent")}
					value={t(
						application.consentedToIdVisibility
							? "idConsentYes"
							: "idConsentNo",
					)}
				/>
				{!!application.invitedByUserId && (
					<InfoRow
						label={t("translation:screens.workerDetails.invitedBy")}
						value={t("invitedYes")}
					/>
				)}
				{!!application.approvedBy && (
					<InfoRow
						label={t("approvedBy")}
						value={application.approvedBy.name}
					/>
				)}
				{application.isMuted && (
					<InfoRow label={t("muted")} value={t("mutedYes")} />
				)}
			</Card>
		</Section>
	);
}

/**
 * How the worker stands on the shift this profile was opened from: where the
 * shift is, their status on it, their slot, a leave or swap they asked for, and
 * what they are owed. Only there when the profile came from a shift.
 */
function ThisShiftSection({ profile }: { profile: Profile }) {
	const { t } = useTranslate("view:workerProfile.thisShift.");
	const { colors } = useTheme();
	/** The report video playing in the app, if any. */
	const [videoUri, setVideoUri] = useState<string | null>(null);
	const [mapModalData, setMapModalData] = useState<{
		location: { latitude: number; longitude: number };
		title: string;
		timestamp: string;
	} | null>(null);

	const shift = profile.shift;
	if (!shift) return null;
	const member = shift.membership;

	// On the shift they are what the shift holds; off it, how they went.
	const theirStatus = !member
		? t("notOnShift")
		: member.exit
			? t(`exit.${member.exit}`, {
					date: member.exitAt
						? formatDate({ date: member.exitAt, template: "date" })
						: "",
				})
			: t(`status.${member.status ?? "pending"}`);

	const owed = member?.paymentAmount ?? shift.amount;
	const pay =
		member && !member.exit && member.status === "confirmed"
			? member.paymentStatus === "paid"
				? t("paid", { amount: formatMoney(owed) })
				: t("unpaid", { amount: formatMoney(owed) })
			: null;

	// Reports sorted by: check_in (1) -> check_out (2) -> report (3), then by createdAt asc
	const rawReports = shift.reports ?? [];
	const sortedReports = [...rawReports].sort((a, b) => {
		const orderA = a.type === "check_in" ? 1 : a.type === "check_out" ? 2 : 3;
		const orderB = b.type === "check_in" ? 1 : b.type === "check_out" ? 2 : 3;
		if (orderA !== orderB) return orderA - orderB;
		return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
	});

	return (
		<Section title={t("title")} Icon={CalendarClock}>
			<Card>
				{!!shift.notes && <InfoRow label={t("notes")} value={shift.notes} />}
				<InfoRow
					label={t("time")}
					value={`${formatDate({ date: shift.startTime, template: "datetime" })} – ${formatDate({ date: shift.endTime, template: "time" })}`}
				/>
				<InfoRow
					label={t("shiftStatus")}
					value={t(`shiftStatuses.${shift.status}`)}
				/>
				<InfoRow label={t("theirStatus")} value={theirStatus} />
				{!!member?.slot?.title && (
					<InfoRow label={t("slot")} value={member.slot.title} />
				)}
				{!!pay && <InfoRow label={t("payment")} value={pay} />}
			</Card>

			{/* Shift Reports Sub-section */}
			<View surface="transparent" style={styles.reportsContainer}>
				<View surface="transparent" style={styles.reportsHeader}>
					<Text
						variant="subheading"
						style={{ fontSize: 15, fontWeight: "600" }}
					>
						{t("reports")}
					</Text>
					<Badge label={`${sortedReports.length}`} color={colors.primary} />
				</View>

				<Card>
					{sortedReports.length === 0 ? (
						<Text variant="muted" style={styles.emptyText}>
							{t("noReports")}
						</Text>
					) : (
						sortedReports.map((report, index) => {
							const isCheckIn = report.type === "check_in";
							const isCheckOut = report.type === "check_out";
							const typeColor = isCheckIn
								? colors.success
								: isCheckOut
									? colors.primary
									: colors.warning;
							const TypeIcon = isCheckIn
								? LogIn
								: isCheckOut
									? LogOut
									: FileText;
							const typeLabel = t(`reportTypes.${report.type}`);
							const formattedTime = formatDate({
								date: report.createdAt,
								template: "datetime",
							});
							const hasValidLoc = isUsableCoordinate(report.location);

							return (
								<View
									key={report.id || index}
									surface="transparent"
									style={[
										styles.reportItem,
										index === sortedReports.length - 1 && {
											borderBottomWidth: 0,
										},
										{ borderBottomColor: colors.border },
									]}
								>
									{/* Report Header: Badge + Timestamp */}
									<View surface="transparent" style={styles.reportItemHead}>
										<View surface="transparent" style={styles.reportBadgeRow}>
											<TypeIcon size={14} color={typeColor} />
											<Badge label={typeLabel} color={typeColor} />
										</View>
										<Text variant="caption" style={{ color: colors.textMuted }}>
											{formattedTime}
										</Text>
									</View>

									{/* Message */}
									{!!report.message && (
										<Text style={styles.reportMessage}>{report.message}</Text>
									)}

									{/* Media preview */}
									{!!report.mediaUrl && report.mediaType === "photo" && (
										<Image
											source={report.mediaUrl}
											style={styles.reportMediaPreview}
											contentFit="cover"
											enablePreview={true}
										/>
									)}
									{!!report.mediaUrl && report.mediaType === "video" && (
										<TouchableOpacity
											style={[
												styles.reportVideoContainer,
												{ borderColor: colors.border },
											]}
											onPress={() => {
												// Played here, not handed to the browser.
												if (report.mediaUrl) setVideoUri(report.mediaUrl);
											}}
										>
											<Video size={18} color={colors.primary} />
											<Text
												style={{ fontSize: 13, color: colors.primary, flex: 1 }}
											>
												{t("attachedMedia")} (Video)
											</Text>
											<ExternalLink size={14} color={colors.textMuted} />
										</TouchableOpacity>
									)}

									{/* Location Info & Buttons */}
									{hasValidLoc && (
										<View
											surface="transparent"
											style={styles.reportLocationContainer}
										>
											<View
												surface="transparent"
												style={styles.reportLocationButtons}
											>
												{/* Button 1: MapLibre Modal */}
												<Button
													variant="outline"
													size="sm"
													icon={<MapPin size={14} color={colors.primary} />}
													textStyle={{ color: colors.primary, fontSize: 13 }}
													label={t("viewMap")}
													onPress={() =>
														setMapModalData({
															location: report.location!,
															title: typeLabel,
															timestamp: formattedTime,
														})
													}
												/>
												{/* Button 2: Deep link to platform map app */}
												<Button
													variant="outline"
													size="sm"
													icon={<ExternalLink size={14} color={colors.text} />}
													textStyle={{ color: colors.text, fontSize: 13 }}
													label={t("openMapApp")}
													onPress={() =>
														openExternalMapApp(report.location!, typeLabel)
													}
												/>
											</View>
										</View>
									)}

									{/* Talk it over with the worker, under the report */}
									{!!report.id && (
										<ReportThread
											reportId={report.id}
											initialCount={report.messageCount ?? 0}
											type={report.type}
											createdAt={report.createdAt}
											note={report.message}
											mediaUrl={report.mediaUrl}
											mediaType={report.mediaType}
											author={{
												id: profile.worker.id,
												name: profile.worker.name,
												image: profile.worker.image,
											}}
										/>
									)}
								</View>
							);
						})
					)}
				</Card>
			</View>

			<Text variant="muted" style={{ color: colors.textMuted, fontSize: 12 }}>
				{t("hint")}
			</Text>

			<VideoPreviewModal uri={videoUri} onClose={() => setVideoUri(null)} />

			{/* MapLibre Modal */}
			{mapModalData && (
				<ReportLocationModal
					visible={!!mapModalData}
					onClose={() => setMapModalData(null)}
					location={mapModalData.location}
					title={mapModalData.title}
					timestamp={mapModalData.timestamp}
				/>
			)}
		</Section>
	);
}

/** "150.000đ", or a dash when there is no amount. */
function formatMoney(value: number | null | undefined) {
	if (value === null || value === undefined) return "—";
	return `${value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}đ`;
}

function FormSection({ form }: { form: Profile["form"] }) {
	const { t } = useTranslate("view:workerProfile.");
	if (form.length === 0) return null;
	return (
		<Section title={t("form")} Icon={FileText}>
			<Card>
				{form.map((answer) =>
					answer.files?.length ? (
						<View
							key={answer.id}
							surface="transparent"
							style={styles.formFilesRow}
						>
							<Text variant="muted" style={styles.formFilesLabel}>
								{answer.name}
							</Text>
							<FieldFilesView type={answer.type} files={answer.files} />
						</View>
					) : (
						<InfoRow key={answer.id} label={answer.name} value={answer.value} />
					),
				)}
			</Card>
		</Section>
	);
}

/**
 * Their record elsewhere — jobs worked and jobs posted — is its own page; here
 * it is one line with the totals and the way there.
 */
function HistoryLink({ profile }: { profile: Profile }) {
	const { t } = useTranslate("view:workerProfile.");
	const { colors } = useTheme();
	const { workHistory, postedJobs } = profile;
	// The shift goes along, so the profile query the page reads is the one already cached.
	const { id, workerId, shiftId } = useLocalSearchParams<{
		id: string;
		workerId: string;
		shiftId?: string;
	}>();
	if (workHistory.length === 0 && postedJobs.length === 0) return null;
	const totalShifts = workHistory.reduce(
		(sum, job) => sum + job.shiftsWorked,
		0,
	);
	return (
		<TouchableOpacity
			activeOpacity={0.7}
			accessibilityRole="button"
			onPress={() => {
				router.push(
					`/employer/jobs/${id}/workers/${workerId}/history${shiftId ? `?shiftId=${encodeURIComponent(shiftId)}` : ""}`,
				);
			}}
		>
			<View
				surface="surface"
				style={[styles.historyLink, { borderColor: colors.border }]}
			>
				<View
					surface="transparent"
					style={[
						styles.historyIcon,
						{ backgroundColor: colors.primary + "14" },
					]}
				>
					<History size={18} color={colors.primary} />
				</View>
				<View surface="transparent" style={styles.listRowText}>
					<Text style={styles.listRowTitle}>{t("historyButton")}</Text>
					<Text variant="caption">
						{t("historySummary", {
							shifts: totalShifts,
							jobs: workHistory.length,
							posted: postedJobs.length,
						})}
					</Text>
				</View>
				<ChevronRight size={18} color={colors.textMuted} />
			</View>
		</TouchableOpacity>
	);
}

export function ExperienceSection({
	workHistory,
}: {
	workHistory: Profile["workHistory"];
}) {
	const { t } = useTranslate("view:workerProfile.");
	const { colors } = useTheme();
	if (workHistory.length === 0) return null;
	// Attendance, not applications: this is the number that says whether they
	// actually turn up.
	const totalShifts = workHistory.reduce(
		(sum, job) => sum + job.shiftsWorked,
		0,
	);

	return (
		<Section title={t("experience")} Icon={History}>
			<Text variant="muted" style={styles.sectionHint}>
				{t("experienceSummary", {
					shifts: totalShifts,
					jobs: workHistory.length,
				})}
			</Text>
			<Card>
				{workHistory.map((job) => (
					<View key={job.id} surface="transparent" style={styles.listRow}>
						<View surface="transparent" style={styles.listRowText}>
							<Text style={styles.listRowTitle} numberOfLines={1}>
								{job.title || t("untitledJob")}
							</Text>
							<Text variant="caption">
								{formatDate({ date: job.createdAt, template: "date" })}
								{" · "}
								{t("shiftsWorked", { count: job.shiftsWorked })}
							</Text>
						</View>
						{job.isThisEmployer && (
							<Badge label={t("yourJob")} color={colors.primary} />
						)}
					</View>
				))}
			</Card>
		</Section>
	);
}

function ReviewsSection({
	reviews,
	myReviewerId,
	canReview,
	onReview,
	onSeeAllReviews,
}: {
	reviews: Profile["reviews"];
	/** Set when the signed-in employer has already reviewed this worker. */
	myReviewerId: string | null;
	/** Only when the two worked together — a pending applicant has not. */
	canReview: boolean;
	onReview: () => void;
	onSeeAllReviews: () => void;
}) {
	const { t } = useTranslate("view:workerProfile.");
	const { colors } = useTheme();
	// Always rendered, unlike the other sections: an empty list is exactly when
	// the employer most needs the button that writes the first review.
	return (
		<Section title={t("reviews")} Icon={Star}>
			<View surface="transparent" style={styles.reviewAction}>
				{canReview && (
					<Button
						onPress={onReview}
						variant="outline"
						size="sm"
						label={t(myReviewerId ? "review.edit" : "review.leave")}
					/>
				)}
				{/* This section carries the reviews that came with the profile;
                    the page has the full list, both directions. */}
				<Button
					onPress={onSeeAllReviews}
					variant="ghost"
					size="sm"
					label={t("view:reviewList.seeAll")}
				/>
			</View>
			<Card>
				{reviews.items.length === 0 && (
					<Text variant="muted" style={styles.emptyText}>
						{t("noReviews")}
					</Text>
				)}
				{reviews.items.map((review, index) => (
					<View key={index} surface="transparent" style={styles.review}>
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
			</Card>
		</Section>
	);
}

function PayoutSection({
	bankAccount,
	workerName,
}: {
	bankAccount: Profile["bankAccount"];
	workerName: string;
}) {
	const { t } = useTranslate("view:workerProfile.");
	const { colors } = useTheme();
	const { token } = useAuth();
	const [showQr, setShowQr] = useState(false);
	const [showNoDefault, setShowNoDefault] = useState(false);
	const [isOpeningBankApp, setIsOpeningBankApp] = useState(false);

	/**
	 * Opens the employer's *own* banking app so they can scan the worker's QR
	 * from inside it. Which app that is comes from their default bank account,
	 * matched to VietQR's deeplink directory by BIN.
	 */
	async function handleOpenBankApp() {
		if (!token || isOpeningBankApp) return;
		setIsOpeningBankApp(true);
		try {
			const account = await fetchDefaultBankAccount(token);
			if (!account) {
				// Raised from here rather than inside the QR modal: two stacked
				// Modals leave the second one unreachable on iOS.
				setShowQr(false);
				setShowNoDefault(true);
				return;
			}
			const link = await VietQrService.getBankAppDeepLink(account.bin);
			if (!link) {
				return Toast.show({
					type: "error",
					text1: t("qr.bankAppUnavailable", { bank: account.shortName }),
				});
			}
			await Linking.openURL(link);
		} catch {
			Toast.show({ type: "error", text1: t("qr.bankAppFailed") });
		} finally {
			setIsOpeningBankApp(false);
		}
	}

	return (
		<Section title={t("payout")} Icon={CreditCard}>
			<Card>
				{bankAccount ? (
					<>
						<InfoRow label={t("bankName")} value={bankAccount.name} />
						<InfoRow label={t("bankNumber")} value={bankAccount.number} />
						{/* Paying is the reason this section exists, so the QR is
                            one tap from the number rather than something to
                            retype into a banking app. */}
						<View surface="transparent" style={styles.payoutAction}>
							<Button
								onPress={() => setShowQr(true)}
								variant="outline"
								size="sm"
								icon={<QrCode size={16} color={colors.primary} />}
								textStyle={{ color: colors.primary }}
								label={t("qr.button")}
							/>
						</View>
					</>
				) : (
					<Text variant="muted" style={styles.emptyText}>
						{t("translation:screens.workerDetails.noBankAccount")}
					</Text>
				)}
			</Card>

			{/* Mounted only while open, so the image is requested when asked for
                rather than on every profile that has a bank account. */}
			{showQr && !!bankAccount && (
				<BankQrModal
					visible
					onClose={() => setShowQr(false)}
					bin={bankAccount.bin}
					accountNumber={bankAccount.number}
					bankName={bankAccount.name}
					workerName={workerName}
					onOpenBankApp={handleOpenBankApp}
					isOpeningBankApp={isOpeningBankApp}
				/>
			)}

			{/* No bank of their own to pay from — the fix is a screen away, so
                the dialog offers it rather than just reporting the problem. */}
			<ConfirmModal
				visible={showNoDefault}
				title={t("qr.noDefaultTitle")}
				description={t("qr.noDefaultDescription")}
				confirmLabel={t("qr.noDefaultConfirm")}
				cancelLabel={t("translation:common.cancel")}
				onConfirm={() => {
					setShowNoDefault(false);
					router.push("/bank-accounts");
				}}
				onCancel={() => setShowNoDefault(false)}
			/>
		</Section>
	);
}

export function PostedJobsSection({
	postedJobs,
}: {
	postedJobs: Profile["postedJobs"];
}) {
	const { t } = useTranslate("view:workerProfile.");
	if (postedJobs.length === 0) return null;
	return (
		<Section title={t("postedJobs")} Icon={Megaphone}>
			<Card>
				{postedJobs.map((job) => (
					<View key={job.id} surface="transparent" style={styles.listRow}>
						<View surface="transparent" style={styles.listRowText}>
							<Text style={styles.listRowTitle} numberOfLines={1}>
								{job.title || t("untitledJob")}
							</Text>
							<Text variant="caption">
								{formatDate({ date: job.createdAt, template: "date" })}
							</Text>
						</View>
					</View>
				))}
			</Card>
		</Section>
	);
}

// ─── Building blocks ─────────────────────────────────────────────────────────

function Card({ children }: { children: ReactNode }) {
	const { colors } = useTheme();
	return (
		<View
			surface="surface"
			style={[styles.card, { borderColor: colors.border }]}
		>
			{children}
		</View>
	);
}

function InfoRow({
	label,
	value,
	placeholder,
}: {
	label: string;
	value: string | null;
	placeholder?: string;
}) {
	return (
		<View surface="transparent" style={styles.infoRow}>
			<Text variant="muted" style={styles.infoLabel}>
				{label}
			</Text>
			<Text style={styles.infoValue}>{value || placeholder || "—"}</Text>
		</View>
	);
}

function Badge({ label, color }: { label: string; color: string }) {
	return (
		<View
			surface="transparent"
			style={[styles.badge, { backgroundColor: color + "1A" }]}
		>
			<Text style={[styles.badgeText, { color }]}>{label}</Text>
		</View>
	);
}

function ProfileUnavailable() {
	const { t } = useTranslate("view:workerProfile.");
	const { colors } = useTheme();
	return (
		<View style={styles.centered}>
			<AlertCircle size={32} color={colors.textMuted} />
			<Text variant="subheading">{t("unavailable")}</Text>
			<Text variant="muted" style={styles.centeredHint}>
				{t("unavailableHint")}
			</Text>
		</View>
	);
}

/** Whole years, from the "YYYY-MM-DD" the server sends. */
function ageFrom(birthDate: string | null) {
	if (!birthDate) return null;
	const born = new Date(birthDate);
	if (Number.isNaN(born.getTime())) return null;
	const now = new Date();
	let age = now.getFullYear() - born.getFullYear();
	const beforeBirthday =
		now.getMonth() < born.getMonth() ||
		(now.getMonth() === born.getMonth() && now.getDate() < born.getDate());
	if (beforeBirthday) age -= 1;
	return age >= 0 && age < 150 ? age : null;
}

const styles = StyleSheet.create({
	formFilesRow: { paddingVertical: 10, gap: 8 },
	formFilesLabel: { fontSize: 13, fontWeight: "600" },
	container: { flex: 1 },
	content: { paddingHorizontal: 16, gap: 24 },
	historyLink: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		borderRadius: 12,
		borderWidth: StyleSheet.hairlineWidth,
		padding: 14,
	},
	historyIcon: {
		width: 36,
		height: 36,
		borderRadius: 18,
		alignItems: "center",
		justifyContent: "center",
	},

	centered: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		padding: 32,
	},
	centeredHint: { textAlign: "center" },

	headerCard: {
		borderRadius: 16,
		borderWidth: StyleSheet.hairlineWidth,
		padding: 16,
		gap: 12,
	},
	headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
	avatar: { width: 56, height: 56, borderRadius: 28 },
	// Room for the corner icon, which is absolutely positioned over this row.
	headerText: { flex: 1, gap: 2, paddingRight: 40 },
	nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
	name: { fontSize: 18 },
	username: { fontSize: 13 },
	headerBadges: {
		flexDirection: "row",
		alignItems: "center",
		flexWrap: "wrap",
		gap: 12,
	},
	ratingRow: { flexDirection: "row", alignItems: "center", gap: 4 },
	ratingValue: { fontSize: 13, fontWeight: "700" },

	actions: { flexDirection: "row", gap: 12 },
	actionBtn: { flex: 1 },

	sectionHint: { fontSize: 13 },
	card: {
		borderRadius: 12,
		borderWidth: StyleSheet.hairlineWidth,
		paddingHorizontal: 14,
		paddingVertical: 4,
	},
	infoRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 16,
		paddingVertical: 10,
	},
	infoLabel: { flex: 1, fontSize: 14 },
	infoValue: {
		flexShrink: 0,
		maxWidth: "55%",
		fontSize: 14,
		fontWeight: "600",
	},
	emptyText: { paddingVertical: 12, fontSize: 14 },
	payoutAction: { paddingVertical: 10, alignItems: "flex-start" },

	listRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 10,
	},
	listRowText: { flex: 1, gap: 2 },
	listRowTitle: { fontSize: 15, fontWeight: "500" },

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

	badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
	badgeText: { fontSize: 12, fontWeight: "600" },

	messageBtn: {
		position: "absolute",
		top: 12,
		right: 12,
		width: 34,
		height: 34,
		borderRadius: 17,
		borderWidth: StyleSheet.hairlineWidth,
		alignItems: "center",
		justifyContent: "center",
	},
	reportsContainer: {
		marginTop: 14,
		gap: 10,
	},
	reportsHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
	},
	reportItem: {
		paddingVertical: 12,
		gap: 8,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	reportItemHead: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 8,
	},
	reportBadgeRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
	},
	reportMessage: {
		fontSize: 14,
		lineHeight: 20,
	},
	reportMediaPreview: {
		width: "100%",
		height: 180,
		borderRadius: 8,
		marginTop: 4,
	},
	reportVideoContainer: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		padding: 10,
		borderRadius: 8,
		borderWidth: StyleSheet.hairlineWidth,
		marginTop: 4,
	},
	reportLocationContainer: {
		marginTop: 4,
		gap: 6,
	},
	reportLocationButtons: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		flexWrap: "wrap",
	},
});
