import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import {
	Check,
	CheckCheck,
	ChevronDown,
	ChevronRight,
	ChevronUp,
	EyeOff,
	Info,
	MapPin,
	MapPinOff,
	QrCode,
	ShieldAlert,
	Users,
	X,
} from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
	RefreshControl,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { type Decision, Decisions } from "@/common/types/action.type";
import { JobUserStatusTypes } from "@/common/types/entity.type";
import MascotLoading from "@/components/mascot/mascot-loading";
import { ConfirmModal } from "@/components/modals/Confirm";
import EmptyState from "@/components/screens/Empty";
import LoginPromptScreen from "@/components/screens/LoginPrompt";
import { type TabConfig, TopTab } from "@/components/top-tab";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import { Switch } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { DAY_KEYS } from "@/constants/date";
import { useAuth } from "@/features/auth/hooks/auth.context";
import type { PendingApplicantJobType } from "@/features/job/types/pending-worker-employer.type";
import type { DueShiftType } from "@/features/shift/types/due-shift.type";
import type {
	PendingPaymentShiftType,
	PendingPaymentWorkerType,
} from "@/features/shift/types/pending-payment.type";
import type { PendingShiftType } from "@/features/shift/types/pending-worker.type";
import { ShiftPaymentStatusTypes } from "@/features/shift-payment/shift-payment.type";
import {
	formatVnd,
	transferDescription,
} from "@/features/shift-payment/vietqr";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import { formatDate, toDate } from "@/services/date.service";
import PaySheet from "@/views/shift-payment/components/pay-sheet";
import useActivitiesView, {
	type PendingShiftRow,
	type PendingTab,
	PendingTabs,
} from "./activities-view.hook";
import PayAllSheet from "./components/pay-all-sheet";

const ActivitiesView = () => {
	const {
		pendingShifts,
		isRefreshing,
		isLoading,
		reload,
		useHandleWorker,
		activeTab,
		setActiveTab,
		applicantJobs,
		applicantTotal,
		loadedApplicants,
		isApplicantListTruncated,
		isLoadingApplicants,
		isRefreshingApplicants,
		reloadApplicants,
		useHandleApplicant,
		dueShifts,
		dueTotal,
		isDueListTruncated,
		isLoadingDue,
		isRefreshingDue,
		reloadDue,
		finishShift,
		finishingShiftIds,
		finishAllDue,
		isFinishingAll,
		autoFinishShifts,
		setAutoFinishShifts,
		paymentWorkers,
		paymentTotal,
		isLoadingPayments,
		isRefreshingPayments,
		reloadPayments,
		hasDueShiftsBadge,
		hasPendingPaymentBadge,
		payAllUserId,
		payAllPrepared,
		isPreparingPayAll,
		isConfirmingPayAll,
		payAllError,
		openPayAll,
		closePayAll,
		confirmPayAll,
		payingShift,
		shiftPayAmount,
		setShiftPayAmount,
		isRecordingShiftPay,
		shiftPayError,
		openShiftPay,
		closeShiftPay,
		recordShiftPay,
	} = useActivitiesView();
	const [confirmFinishAll, setConfirmFinishAll] = useState(false);
	// Collapsed by default: the total and the two buttons are what the tab is
	// for, and a worker with several shifts would otherwise push the next one
	// off the screen.
	const [expandedWorkers, setExpandedWorkers] = useState<string[]>([]);
	const toggleWorker = (userId: string) =>
		setExpandedWorkers((ids) =>
			ids.includes(userId)
				? ids.filter((id) => id !== userId)
				: [...ids, userId],
		);
	// Both are called unconditionally, whichever tab is showing: they hold the
	// in-flight decisions, and a hook cannot be skipped for the hidden tab.
	const { processingWorkers, handleWorker } = useHandleWorker();
	const { processingApplicants, handleApplicant } = useHandleApplicant();
	const {
		state: { auth },
	} = useAuth();
	const { t } = useTranslate("screens.employerPending.");
	const { t: tRoot } = useTranslation();
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();

	const isWorkerLoading = (workerId: string, shiftId: string) =>
		processingWorkers.some(
			(w) => w.workerId === workerId && w.shiftId === shiftId,
		);

	/** True while every worker on the shift is mid-decision — i.e. "approve all". */
	const isShiftLoading = (shift: PendingShiftType) =>
		shift.workers.length > 0 &&
		shift.workers.every((w) => isWorkerLoading(w.id, shift.shiftId));

	const decide = (shiftId: string, workerIds: string[], action: Decision) =>
		handleWorker({
			workers: workerIds.map((workerId) => ({ workerId, shiftId })),
			action,
		});

	const isApplicantLoading = (workerId: string, jobId: string) =>
		processingApplicants.some(
			(a) => a.workerId === workerId && a.jobId === jobId,
		);

	const isJobLoading = (job: PendingApplicantJobType) =>
		job.workers.length > 0 &&
		job.workers.every((w) => isApplicantLoading(w.id, job.jobId));

	const decideApplication = (
		jobId: string,
		workerIds: string[],
		action: Decision,
	) =>
		handleApplicant({
			applicants: workerIds.map((workerId) => ({ workerId, jobId })),
			action,
		});

	const renderItem = ({ item }: { item: PendingShiftRow }) => (
		<View
			surface="background"
			style={[styles.shiftCard, { borderColor: colors.border }]}
		>
			{/* Shift header: which job, when, and how many are waiting */}
			<View surface="transparent" style={styles.shiftHeader}>
				{/* The job and its hours are what identifies the shift, so they are
            the handle for opening it. */}
				<TouchableOpacity
					onPress={() => router.push(`/employer/shifts/${item.shiftId}`)}
					activeOpacity={0.7}
					accessibilityRole="button"
					style={styles.shiftHeading}
				>
					{!!item.title && (
						<Text
							variant="subheading"
							style={styles.jobTitle}
							numberOfLines={1}
						>
							{item.title}
						</Text>
					)}
					<Text style={[styles.shiftWhen, { color: colors.textMuted }]}>
						{formatShiftWhen(item, t)}
					</Text>
					<ShiftPlaceRow
						hasMultiplePlaces={item.hasMultiplePlaces}
						place={item.place}
					/>
				</TouchableOpacity>

				<CountBadge count={item.workers.length} />
			</View>

			{/* The endpoint groups by the applicants' job status, so this is true of
          everyone on the card — one notice rather than a chip per row. */}
			{item.jobStatus === JobUserStatusTypes.Pending && (
				<View
					surface="transparent"
					style={[
						styles.jobPendingNote,
						{ backgroundColor: colors.warning + "18" },
					]}
				>
					<ShieldAlert size={13} color={colors.warning} />
					<Text style={[styles.jobPendingText, { color: colors.warning }]}>
						{t("jobPendingNote")}
					</Text>
				</View>
			)}

			{/* One row per worker */}
			{item.workers.map((worker) => {
				const loading = isWorkerLoading(worker.id, item.shiftId);
				return (
					<View
						key={worker.id}
						surface="transparent"
						style={[styles.workerRow, { borderTopColor: colors.border }]}
					>
						{/* Deciding on an applicant usually means looking them up first,
                so the avatar and name open the same profile page the job's
                worker list opens — with the shift, so it opens on this
                shift's section: their status, check-in/out and reports. */}
						<TouchableOpacity
							onPress={() =>
								router.push(
									`/employer/jobs/${item.jobId}/workers/${worker.id}?shiftId=${encodeURIComponent(item.shiftId)}`,
								)
							}
							activeOpacity={0.7}
							accessibilityRole="button"
							accessibilityLabel={worker.name}
							style={styles.workerIdentity}
						>
							<Image source={worker.image} style={styles.avatar} />
							<Text style={styles.workerName} numberOfLines={1}>
								{worker.name}
							</Text>
						</TouchableOpacity>

						<DecisionButtons
							loading={loading}
							onReject={() =>
								decide(item.shiftId, [worker.id], Decisions.Reject)
							}
							onApprove={() =>
								decide(item.shiftId, [worker.id], Decisions.Accept)
							}
						/>
					</View>
				);
			})}

			{/* Deciding one by one gets tedious once a shift has a few applicants */}
			{item.workers.length > 1 && (
				<ApproveAllButton
					loading={isShiftLoading(item)}
					count={item.workers.length}
					onPress={() =>
						decide(
							item.shiftId,
							item.workers.map((w) => w.id),
							Decisions.Accept,
						)
					}
				/>
			)}
		</View>
	);

	/**
	 * The job queue: these workers are not on the job yet, so the decision is on
	 * their application rather than on a shift.
	 */
	const renderJobItem = ({ item }: { item: PendingApplicantJobType }) => (
		<View
			surface="background"
			style={[styles.shiftCard, { borderColor: colors.border }]}
		>
			<View surface="transparent" style={styles.shiftHeader}>
				<TouchableOpacity
					onPress={() => router.push(`/employer/jobs/${item.jobId}`)}
					activeOpacity={0.7}
					accessibilityRole="button"
					style={styles.shiftHeading}
				>
					{/* Jobs can be saved without a title, so this is never assumed */}
					<Text variant="subheading" style={styles.jobTitle} numberOfLines={1}>
						{item.title || t("untitledJob")}
					</Text>
				</TouchableOpacity>

				<CountBadge count={item.workers.length} />
			</View>

			{item.workers.map((worker) => {
				const loading = isApplicantLoading(worker.id, item.jobId);
				return (
					<View
						key={worker.id}
						surface="transparent"
						style={[styles.workerRow, { borderTopColor: colors.border }]}
					>
						<TouchableOpacity
							onPress={() =>
								router.push(`/employer/jobs/${item.jobId}/workers/${worker.id}`)
							}
							activeOpacity={0.7}
							accessibilityRole="button"
							accessibilityLabel={worker.name}
							style={styles.workerIdentity}
						>
							<Image source={worker.image} style={styles.avatar} />
							<View surface="transparent" style={styles.workerText}>
								<Text style={styles.workerNameStacked} numberOfLines={1}>
									{worker.name}
								</Text>
								{/* Someone the employer invited is a different decision from
                    a cold application, so it is worth calling out. */}
								{!!worker.invitedByUserId && (
									<Text
										style={[styles.invitedChip, { color: colors.primary }]}
										numberOfLines={1}
									>
										{t("invited")}
									</Text>
								)}
							</View>
						</TouchableOpacity>

						<DecisionButtons
							loading={loading}
							onReject={() =>
								decideApplication(item.jobId, [worker.id], Decisions.Reject)
							}
							onApprove={() =>
								decideApplication(item.jobId, [worker.id], Decisions.Accept)
							}
						/>
					</View>
				);
			})}

			{item.workers.length > 1 && (
				<ApproveAllButton
					loading={isJobLoading(item)}
					count={item.workers.length}
					onPress={() =>
						decideApplication(
							item.jobId,
							item.workers.map((w) => w.id),
							Decisions.Accept,
						)
					}
				/>
			)}
		</View>
	);

	/**
	 * A shift that is over but still in progress. Nothing to decide about
	 * people here — only to confirm it happened, which closes it.
	 */
	const renderDueItem = ({ item }: { item: DueShiftType }) => (
		<View
			surface="background"
			style={[styles.shiftCard, { borderColor: colors.border }]}
		>
			<View surface="transparent" style={styles.shiftHeader}>
				<TouchableOpacity
					onPress={() => router.push(`/employer/shifts/${item.id}`)}
					activeOpacity={0.7}
					accessibilityRole="button"
					style={styles.shiftHeading}
				>
					<Text variant="subheading" style={styles.jobTitle} numberOfLines={1}>
						{item.jobTitle || t("untitledJob")}
					</Text>
					<Text style={[styles.shiftWhen, { color: colors.textMuted }]}>
						{formatShiftWhen(item, t)}
					</Text>
					<ShiftPlaceRow
						hasMultiplePlaces={item.hasMultiplePlaces}
						place={item.place}
					/>
				</TouchableOpacity>

				<View surface="transparent" style={styles.dueMeta}>
					<CountBadge count={item.workerCount} />
					{item.paymentAmount != null && (
						<Text style={[styles.duePay, { color: colors.textMuted }]}>
							{item.maxPaymentAmount != null &&
							item.maxPaymentAmount > item.paymentAmount
								? t("duePayAmount", {
										amount: `${formatVnd(item.paymentAmount)} - ${formatVnd(item.maxPaymentAmount)}`,
									})
								: t("duePayAmount", { amount: formatVnd(item.paymentAmount) })}
						</Text>
					)}
				</View>
			</View>

			<View
				surface="transparent"
				style={[styles.dueActions, { borderTopColor: colors.border }]}
			>
				<TouchableOpacity
					onPress={() => router.push(`/employer/shifts/${item.id}`)}
					activeOpacity={0.7}
					accessibilityRole="button"
					style={[styles.dueDetailBtn, { borderColor: colors.border }]}
				>
					<Info size={14} color={colors.textMuted} />
					<Text
						style={[styles.dueDetailLabel, { color: colors.textMuted }]}
						numberOfLines={1}
					>
						{t("shiftDetail")}
					</Text>
				</TouchableOpacity>
				<Button
					onPress={() => finishShift(item.id)}
					size="sm"
					loading={finishingShiftIds.includes(item.id)}
					style={[styles.dueFinishBtn, { backgroundColor: colors.success }]}
					icon={<CheckCheck size={14} color={colors.background} />}
					label={t("finish")}
					textStyle={[styles.dueDetailLabel, { color: colors.background }]}
				/>
			</View>
		</View>
	);

	/**
	 * One worker the employer still owes: who, how many shifts, and the total.
	 * Opens the screen listing each unpaid shift, where paying starts.
	 */
	const renderPaymentShift = (
		worker: PendingPaymentWorkerType,
		shift: PendingPaymentShiftType,
	) => (
		<View
			key={shift.shiftId}
			surface="transparent"
			style={[styles.paymentShiftRow, { borderTopColor: colors.border }]}
		>
			<View surface="transparent" style={styles.workerText}>
				<Text style={styles.paymentShiftTitle} numberOfLines={1}>
					{shift.jobTitle || t("untitledJob")}
				</Text>
				<Text style={[styles.shiftWhen, { color: colors.textMuted }]}>
					{formatShiftWhen(shift, t)}
				</Text>
				<ShiftPlaceRow
					hasMultiplePlaces={shift.hasMultiplePlaces}
					place={shift.place}
				/>
			</View>
			<Text style={styles.paymentAmount}>
				{formatVnd(shift.remainingAmount)}
			</Text>
			{/* The shift itself, then everyone else waiting to be paid for it — two
          different questions about the same shift, so two buttons. */}
			<TouchableOpacity
				onPress={() => router.push(`/employer/shifts/${shift.shiftId}`)}
				activeOpacity={0.7}
				accessibilityRole="button"
				accessibilityLabel={t("shiftDetail")}
				style={[styles.iconButton, { borderColor: colors.border }]}
			>
				<Info size={15} color={colors.textMuted} />
			</TouchableOpacity>
			<TouchableOpacity
				onPress={() =>
					router.push(`/employer/shifts/${shift.shiftId}/payments`)
				}
				activeOpacity={0.7}
				accessibilityRole="button"
				accessibilityLabel={t("shiftPayments")}
				style={[styles.iconButton, { borderColor: colors.border }]}
			>
				<Users size={15} color={colors.textMuted} />
			</TouchableOpacity>
			{/* This shift alone, for this worker — the QR, the amount and the
          confirmation. "QR trả tất cả" above covers every shift at once. */}
			<TouchableOpacity
				onPress={() => openShiftPay(worker, shift)}
				activeOpacity={0.7}
				accessibilityRole="button"
				accessibilityLabel={t("payShift")}
				style={[styles.iconButton, { borderColor: colors.success }]}
			>
				<QrCode size={15} color={colors.success} />
			</TouchableOpacity>
		</View>
	);

	/**
	 * One worker and what they are owed. Four ways on: one QR for the lot, the
	 * worker's own list, and per shift its detail and its pay-out list.
	 *
	 * Only the first few shifts are listed — the rest are behind "see all",
	 * which is the same screen the button opens.
	 */
	const renderPaymentItem = ({ item }: { item: PendingPaymentWorkerType }) => {
		const isExpanded = expandedWorkers.includes(item.user.id);
		return (
			<View
				surface="background"
				style={[styles.shiftCard, { borderColor: colors.border }]}
			>
				{/* The whole header is the toggle: a card that can open should say so
          by being pressable, not by hiding a chevron in a corner. */}
				<TouchableOpacity
					onPress={() => toggleWorker(item.user.id)}
					activeOpacity={0.7}
					accessibilityRole="button"
					accessibilityState={{ expanded: isExpanded }}
					accessibilityLabel={item.user.name}
					style={styles.shiftHeader}
				>
					<Image source={item.user.image} style={styles.avatar} />
					<View surface="transparent" style={styles.workerText}>
						<Text style={styles.workerNameStacked} numberOfLines={1}>
							{item.user.name}
						</Text>
						<Text style={[styles.shiftWhen, { color: colors.textMuted }]}>
							{t("paymentShiftCount", { count: item.shifts.length })}
						</Text>
					</View>
					<Text style={[styles.paymentTotal, { color: colors.warning }]}>
						{formatVnd(item.totals.remainingAmount)}
					</Text>
					{isExpanded ? (
						<ChevronUp size={16} color={colors.textMuted} />
					) : (
						<ChevronDown size={16} color={colors.textMuted} />
					)}
				</TouchableOpacity>

				<View
					surface="transparent"
					style={[
						styles.paymentActions,
						!isExpanded && styles.paymentActionsLast,
					]}
				>
					<Button
						onPress={() => openPayAll(item.user.id)}
						size="sm"
						style={[styles.payAllBtn, { backgroundColor: colors.success }]}
						icon={<QrCode size={14} color={colors.background} />}
						label={t("payAll")}
						textStyle={[styles.payAllLabel, { color: colors.background }]}
					/>
					<Button
						onPress={() =>
							router.push(`/employer/pending-payments/${item.user.id}`)
						}
						size="sm"
						variant="outline"
						style={styles.payAllBtn}
						icon={<ChevronRight size={14} color={colors.text} />}
						label={t("paymentSeeAll")}
						textStyle={styles.payAllLabel}
					/>
				</View>

				{isExpanded && (
					<>
						{item.shifts
							.slice(0, 3)
							.map((shift) => renderPaymentShift(item, shift))}
						{item.shifts.length > 3 && (
							<Text
								style={[
									styles.paymentMore,
									{ color: colors.textMuted, borderTopColor: colors.border },
								]}
							>
								{t("paymentMoreShifts", { count: item.shifts.length - 3 })}
							</Text>
						)}
					</>
				)}
			</View>
		);
	};

	if (!auth) return <LoginPromptScreen />;

	const contentPadding = {
		// The tab bar already sits under the status bar, so the list starts below it.
		paddingTop: 16,
		paddingBottom: 16 + insets.bottom,
	};

	// A ScrollView rather than FlashList's ListEmptyComponent: an empty list has
	// no content to pull against, so the refresh gesture never fires and the only
	// way back from an empty state would be to leave the screen. flexGrow makes
	// the content fill the viewport, and alwaysBounceVertical keeps iOS pullable
	// even though it exactly fits.
	const emptyList = (
		refreshing: boolean,
		onRefresh: () => void,
		title: string,
		description: string,
		header?: React.ReactNode,
	) => (
		<ScrollView
			contentContainerStyle={[styles.emptyContent, contentPadding]}
			alwaysBounceVertical
			refreshControl={
				<RefreshControl
					refreshing={refreshing}
					onRefresh={onRefresh}
					tintColor={colors.primary}
					colors={[colors.primary]}
				/>
			}
		>
			{header}
			<EmptyState title={title} description={description} />
		</ScrollView>
	);

	/**
	 * The other side of the applicant queues: everyone who dropped out of them
	 * by leaving, being denied or being removed. A separate screen rather than a
	 * third tab — it has its own filters and answers a different question.
	 *
	 * After the last tab, scrolling sideways with them, rather than pinned at
	 * the edge of the bar.
	 */
	const hiddenLink = (
		<TouchableOpacity
			onPress={() => router.push("/employer/hidden-workers")}
			activeOpacity={0.7}
			accessibilityRole="button"
			style={[styles.hiddenBtn, { borderColor: colors.border }]}
		>
			<EyeOff size={14} color={colors.textMuted} />
			<Text style={[styles.hiddenBtnText, { color: colors.textMuted }]}>
				{t("hidden")}
			</Text>
		</TouchableOpacity>
	);

	const shiftTab = isLoading ? (
		<View style={styles.loadingContainer}>
			<MascotLoading title={tRoot("screens.mascotLoading.activities")} />
		</View>
	) : !pendingShifts.length ? (
		emptyList(isRefreshing, reload, t("emptyTitle"), t("emptyDescription"))
	) : (
		<FlashList
			data={pendingShifts}
			renderItem={renderItem}
			keyExtractor={(item) => item.key}
			contentContainerStyle={{ ...styles.listContainer, ...contentPadding }}
			ItemSeparatorComponent={Separator}
			onRefresh={reload}
			refreshing={isRefreshing}
		/>
	);

	const jobTab = isLoadingApplicants ? (
		<View style={styles.loadingContainer}>
			<MascotLoading title={tRoot("screens.mascotLoading.activities")} />
		</View>
	) : !applicantJobs.length ? (
		emptyList(
			isRefreshingApplicants,
			reloadApplicants,
			t("emptyJobTitle"),
			t("emptyJobDescription"),
		)
	) : (
		<FlashList
			data={applicantJobs}
			renderItem={renderJobItem}
			keyExtractor={(item) => item.jobId}
			contentContainerStyle={{ ...styles.listContainer, ...contentPadding }}
			ItemSeparatorComponent={Separator}
			onRefresh={reloadApplicants}
			refreshing={isRefreshingApplicants}
			// The server caps the flat rows before grouping, so a truncated response
			// can cut a job off mid-list with nothing in the payload saying so.
			ListFooterComponent={
				isApplicantListTruncated ? (
					<Text variant="caption" style={styles.truncatedNote}>
						{t("showingOf", { shown: loadedApplicants, total: applicantTotal })}
					</Text>
				) : null
			}
		/>
	);

	/**
	 * Sits above the list whatever its state — the switch matters most when the
	 * list is empty, since turning it on is how it stays that way.
	 */
	const dueHeader = (
		<View surface="transparent" style={styles.dueHeader}>
			<View surface="transparent" style={styles.autoFinishRow}>
				<View surface="transparent" style={styles.autoFinishText}>
					<Text style={styles.autoFinishLabel}>{t("autoFinish")}</Text>
					<Text style={[styles.autoFinishHint, { color: colors.textMuted }]}>
						{t("autoFinishHint")}
					</Text>
				</View>
				<Switch
					checked={autoFinishShifts}
					onCheckedChange={setAutoFinishShifts}
				/>
			</View>
			{dueShifts.length > 0 && (
				<Button
					onPress={() => setConfirmFinishAll(true)}
					size="sm"
					loading={isFinishingAll}
					style={[styles.finishAllBtn, { backgroundColor: colors.success }]}
					icon={<CheckCheck size={14} color={colors.background} />}
					label={t("finishAll", { count: dueTotal })}
					textStyle={[styles.finishAllLabel, { color: colors.background }]}
				/>
			)}
		</View>
	);

	const dueList = isLoadingDue ? (
		<View style={styles.loadingContainer}>
			<MascotLoading title={tRoot("screens.mascotLoading.activities")} />
		</View>
	) : !dueShifts.length ? (
		emptyList(
			isRefreshingDue,
			reloadDue,
			t("emptyDueTitle"),
			t("emptyDueDescription"),
			dueHeader,
		)
	) : (
		<FlashList
			data={dueShifts}
			renderItem={renderDueItem}
			keyExtractor={(item) => item.id}
			contentContainerStyle={{ ...styles.listContainer, ...contentPadding }}
			ItemSeparatorComponent={Separator}
			onRefresh={reloadDue}
			refreshing={isRefreshingDue}
			ListHeaderComponent={dueHeader}
			ListFooterComponent={
				isDueListTruncated ? (
					<Text variant="caption" style={styles.truncatedNote}>
						{t("showingDueOf", { shown: dueShifts.length, total: dueTotal })}
					</Text>
				) : null
			}
		/>
	);

	const dueTab = (
		<View surface="transparent" style={styles.container}>
			{dueList}
			<ConfirmModal
				visible={confirmFinishAll}
				title={t("finishAllConfirmTitle", { count: dueTotal })}
				description={t("finishAllConfirmDescription")}
				confirmLabel={t("finishAllConfirm")}
				onConfirm={() => {
					setConfirmFinishAll(false);
					finishAllDue();
				}}
				onCancel={() => setConfirmFinishAll(false)}
			/>
		</View>
	);

	const paymentTab = isLoadingPayments ? (
		<View style={styles.loadingContainer}>
			<MascotLoading title={tRoot("screens.mascotLoading.activities")} />
		</View>
	) : !paymentWorkers.length ? (
		emptyList(
			isRefreshingPayments,
			reloadPayments,
			t("emptyPaymentTitle"),
			t("emptyPaymentDescription"),
		)
	) : (
		<FlashList
			data={paymentWorkers}
			renderItem={renderPaymentItem}
			keyExtractor={(item) => item.user.id}
			contentContainerStyle={{ ...styles.listContainer, ...contentPadding }}
			ItemSeparatorComponent={Separator}
			onRefresh={reloadPayments}
			refreshing={isRefreshingPayments}
			ListHeaderComponent={
				<View surface="transparent" style={styles.paymentSummary}>
					<Text style={[styles.shiftWhen, { color: colors.textMuted }]}>
						{t("paymentTotalLabel")}
					</Text>
					<Text style={[styles.paymentGrandTotal, { color: colors.warning }]}>
						{formatVnd(paymentTotal)}
					</Text>
				</View>
			}
		/>
	);

	const tabConfig: TabConfig[] = [
		{ value: PendingTabs.Shift, title: t("tabs.shift") },
		{
			// A dot, not a count: the tab only needs to say there is something
			// waiting, and the real numbers are on the cards inside it.
			value: PendingTabs.Job,
			title: t("tabs.job"),
			showBadge: applicantTotal > 0,
		},
		{
			value: PendingTabs.Due,
			title: t("tabs.due"),
			showBadge: hasDueShiftsBadge,
		},
		{
			value: PendingTabs.Payment,
			title: t("tabs.payment"),
			showBadge: hasPendingPaymentBadge,
		},
	];

	return (
		<View style={[styles.container, { paddingTop: insets.top }]}>
			<View style={styles.wideWrap}>
				<TopTab
					config={tabConfig}
					activeValue={activeTab}
					onTabChange={(value) => setActiveTab(value as PendingTab)}
					trailing={hiddenLink}
				>
					{/* One QR for everything a worker is owed. Mounted here rather than
            per card, so only one can ever be open. */}
					{!!payAllUserId && (
						<PayAllSheet
							prepared={payAllPrepared}
							isLoading={isPreparingPayAll}
							isConfirming={isConfirmingPayAll}
							error={payAllError}
							onConfirm={confirmPayAll}
							onClose={closePayAll}
						/>
					)}
					{/* One shift, one worker. Mounted here for the same reason as the
            pay-all sheet: only one can be open. */}
					{!!payingShift && (
						<PaySheet
							worker={{
								user: {
									id: payingShift.worker.user.id,
									name: payingShift.worker.user.name,
									username: payingShift.worker.user.username,
									image: payingShift.worker.user.image ?? "",
								},
								status: payingShift.shift.paymentStatus,
								payment: {
									defaultAmount: payingShift.shift.owedAmount,
									transferredAmount: 0,
									remainingAmount: payingShift.shift.remainingAmount,
									paymentStatus: ShiftPaymentStatusTypes.Unpaid,
								},
								bankAccount: payingShift.worker.bankAccount ?? null,
							}}
							amount={shiftPayAmount}
							onAmountChange={setShiftPayAmount}
							addInfo={transferDescription(
								payingShift.shift.jobTitle,
								payingShift.shift.startTime,
							)}
							isRecording={isRecordingShiftPay}
							error={shiftPayError}
							onConfirm={(reason) => recordShiftPay(undefined, reason)}
							onSaveAmount={(reason) =>
								recordShiftPay(ShiftPaymentStatusTypes.Unpaid, reason)
							}
							onClose={closeShiftPay}
						/>
					)}
					{activeTab === PendingTabs.Shift
						? shiftTab
						: activeTab === PendingTabs.Job
							? jobTab
							: activeTab === PendingTabs.Due
								? dueTab
								: paymentTab}
				</TopTab>
			</View>
		</View>
	);
};

export default ActivitiesView;

function ShiftPlaceRow({
	hasMultiplePlaces,
	place,
}: {
	hasMultiplePlaces?: boolean | null;
	place?: { id: string; name?: string | null; address?: string | null } | null;
}) {
	const { colors } = useTheme();
	const { t } = useTranslate("screens.employerJobShifts.");
	if (!hasMultiplePlaces) return null;

	const isMissingPlace = !place || (!place.name && !place.address);
	const placeLabel = isMissingPlace
		? t("noPlace", {
				defaultValue: "Chưa gắn địa điểm",
			})
		: place?.name || place?.address || "";

	return (
		<View surface="transparent" style={styles.shiftPlaceRow}>
			{isMissingPlace ? (
				<MapPinOff size={12} color={colors.warning} />
			) : (
				<MapPin size={12} color={colors.textMuted} />
			)}
			<Text
				style={[
					styles.shiftPlaceText,
					{ color: isMissingPlace ? colors.warning : colors.textMuted },
				]}
				numberOfLines={1}
			>
				{placeLabel}
			</Text>
		</View>
	);
}

function Separator() {
	return <View surface="transparent" style={{ height: 12 }} />;
}

/** How many are waiting on this card. */
function CountBadge({ count }: { count: number }) {
	const { colors } = useTheme();
	return (
		<View
			surface="transparent"
			style={[styles.countBadge, { backgroundColor: colors.primary + "18" }]}
		>
			<Users size={12} color={colors.primary} />
			<Text style={[styles.countText, { color: colors.primary }]}>{count}</Text>
		</View>
	);
}

function DecisionButtons({
	loading,
	onApprove,
	onReject,
}: {
	loading: boolean;
	onApprove: () => void;
	onReject: () => void;
}) {
	const { t } = useTranslate("screens.employerPending.");
	const { colors } = useTheme();
	return (
		<View surface="transparent" style={styles.actions}>
			<Button
				onPress={onReject}
				variant="outline"
				size="icon"
				loading={loading}
				accessibilityLabel={t("reject")}
				style={[styles.actionBtn, { borderColor: colors.danger }]}
				icon={<X size={16} color={colors.danger} />}
			/>
			<Button
				onPress={onApprove}
				size="icon"
				loading={loading}
				accessibilityLabel={t("approve")}
				style={[styles.actionBtn, { backgroundColor: colors.success }]}
				icon={<Check size={16} color={colors.background} />}
			/>
		</View>
	);
}

function ApproveAllButton({
	loading,
	count,
	onPress,
}: {
	loading: boolean;
	count: number;
	onPress: () => void;
}) {
	const { t } = useTranslate("screens.employerPending.");
	const { colors } = useTheme();
	return (
		<Button
			onPress={onPress}
			variant="ghost"
			size="sm"
			loading={loading}
			style={[styles.approveAllBtn, { borderTopColor: colors.border }]}
			icon={<Check size={14} color={colors.success} />}
			label={t("approveAll", { count })}
			textStyle={[styles.approveAllLabel, { color: colors.success }]}
		/>
	);
}

/** "Monday, 5/9 - 08:00 to 12:00" — the day, then the hours worked. */
export function formatShiftWhen(
	shift: Pick<PendingShiftType, "startTime" | "endTime">,
	t: ReturnType<typeof useTranslate>["t"],
) {
	const start = toDate(shift.startTime);
	const weekday = t(
		`translation:calendar.days.long.${DAY_KEYS[start.getDay()]}`,
	);
	const from = formatDate({ date: start, template: "time" });
	const to = formatDate({ date: toDate(shift.endTime), template: "time" });
	return `${weekday}, ${start.getDate()}/${start.getMonth() + 1} · ${from} – ${to}`;
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	loadingContainer: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
	},
	listContainer: { paddingHorizontal: 16 },
	wideWrap: { flex: 1, width: "100%", maxWidth: 720, alignSelf: "center" },
	// flexGrow, not flex: the content has to be allowed to fill the viewport so
	// EmptyState's own flex:1 can centre it.
	emptyContent: { flexGrow: 1, paddingHorizontal: 16 },
	truncatedNote: { paddingTop: 12, textAlign: "center" },

	hiddenBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 10,
		paddingVertical: 6,
		borderRadius: 999,
		borderWidth: 1,
	},
	hiddenBtnText: { fontSize: 12, fontWeight: "600" },

	/* ── Shift card ── */
	shiftCard: {
		borderWidth: 1,
		borderRadius: 12,
		paddingHorizontal: 14,
		paddingTop: 12,
	},
	shiftHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingBottom: 12,
	},
	shiftHeading: { flex: 1, gap: 2 },
	jobTitle: { fontSize: 15 },
	shiftWhen: { fontSize: 12, fontWeight: "500" },
	shiftPlaceRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		marginTop: 2,
	},
	shiftPlaceText: {
		fontSize: 12,
		lineHeight: 16,
	},
	countBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		paddingHorizontal: 8,
		paddingVertical: 4,
		borderRadius: 999,
	},
	countText: { fontSize: 12, fontWeight: "700" },
	jobPendingNote: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 10,
		paddingVertical: 7,
		borderRadius: 8,
		marginBottom: 12,
	},
	jobPendingText: { flex: 1, fontSize: 11, fontWeight: "600", lineHeight: 15 },

	/* ── Worker row ── */
	workerRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 10,
		borderTopWidth: 1,
	},
	workerIdentity: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
	},
	workerText: { flex: 1, gap: 2 },
	avatar: { width: 36, height: 36, borderRadius: 18 },
	workerName: { flex: 1, fontSize: 14, fontWeight: "500" },
	// No flex: this one sits in a column beside the "invited" chip, where a
	// flexed Text would stretch the row's height instead of its width.
	workerNameStacked: { fontSize: 14, fontWeight: "500" },
	invitedChip: { fontSize: 11, fontWeight: "600" },
	actions: { flexDirection: "row", gap: 8 },
	actionBtn: { width: 34, height: 34, borderRadius: 8 },

	approveAllBtn: {
		height: "auto",
		gap: 6,
		paddingVertical: 12,
		borderTopWidth: 1,
	},
	approveAllLabel: { fontSize: 13, fontWeight: "600" },

	/* ── Due tab header ── */
	dueHeader: {
		paddingBottom: 16,
		gap: 12,
	},
	autoFinishRow: { flexDirection: "row", alignItems: "center", gap: 12 },
	autoFinishText: { flex: 1, gap: 2 },
	autoFinishLabel: { fontSize: 14, fontWeight: "600" },
	autoFinishHint: { fontSize: 12, lineHeight: 16 },
	finishAllBtn: { borderRadius: 10, gap: 6 },
	finishAllLabel: { fontSize: 13, fontWeight: "700" },

	dueMeta: { alignItems: "flex-end", gap: 4 },
	dueActions: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingVertical: 10,
		borderTopWidth: 1,
	},
	dueDetailBtn: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		height: 34,
		borderRadius: 8,
		borderWidth: 1,
	},
	dueDetailLabel: { fontSize: 12, fontWeight: "700" },
	dueFinishBtn: { flex: 1, height: 34, borderRadius: 8, gap: 6 },
	duePay: { fontSize: 12, fontWeight: "600" },

	/* ── Awaiting payment ── */
	paymentTotal: { fontSize: 15, fontWeight: "700" },
	paymentAmount: { fontSize: 13, fontWeight: "600" },
	paymentActions: { flexDirection: "row", gap: 8, paddingBottom: 12 },
	paymentActionsLast: { paddingBottom: 14 },
	payAllBtn: { flex: 1, borderRadius: 10, gap: 6 },
	payAllLabel: { fontSize: 13, fontWeight: "700" },
	paymentShiftRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingVertical: 10,
		borderTopWidth: 1,
	},
	paymentShiftTitle: { fontSize: 14, fontWeight: "500" },
	iconButton: {
		width: 32,
		height: 32,
		borderRadius: 8,
		borderWidth: 1,
		alignItems: "center",
		justifyContent: "center",
	},
	paymentMore: {
		fontSize: 12,
		fontWeight: "600",
		paddingTop: 10,
		paddingBottom: 12,
		borderTopWidth: 1,
	},
	paymentCard: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingBottom: 12,
	},
	paymentSummary: { paddingBottom: 12, gap: 2 },
	paymentGrandTotal: { fontSize: 22, fontWeight: "800" },
});
