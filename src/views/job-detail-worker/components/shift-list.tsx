import {
	Banknote,
	CheckCircle2,
	Clock,
	Info,
	MapPin,
	MapPinOff,
	RotateCcw,
	Users,
	Zap,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Platform,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
	type ViewInstance,
} from "react-native";
import { shadow } from "@/common/styles/shadow";
import {
	type ShiftUserExitType,
	ShiftUserExitTypes,
	ShiftUserStatusTypes,
} from "@/common/types/entity.type";
import { Skeleton } from "@/components/ui/skeloton";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useWorkerJobShifts } from "@/features/job/job-detail-worker.query";
import { useJobSearchStore } from "@/features/job-search/search-job.store";
import { useTheme } from "@/hooks/contexts/theme.context";
import type { Language } from "@/i18n";
import DateServices, { formatDate } from "@/services/date.service";
import NumberService from "@/services/Number";
import { isValidPlaceName } from "@/services/Place";
import PaymentFilter from "@/views/home-worker/components/Filters/PaymentFilter";
import ScheduleFilter from "@/views/home-worker/components/Filters/ScheduleFilter";
import ShiftFilter from "@/views/home-worker/components/Filters/ShiftFilter";
import type {
	JobDetailWorkerType,
	WorkerShiftType,
} from "../../../features/job/types/job-detail-worker.type";
import PlaceFilter from "./place-filter";
import ShiftDetailModal from "./shift-detail-modal";

type Shift = WorkerShiftType;
type Colors = ReturnType<typeof useTheme>["colors"];

/**
 * Capitalises the first letter only. Intl writes Vietnamese weekdays in lower
 * case ("thứ năm, 1/10"), and CSS capitalize would turn "Ngày mai" into
 * "Ngày Mai".
 */
const capitalize = (text: string) =>
	text.charAt(0).toUpperCase() + text.slice(1);

// ─── Exit ─────────────────────────────────────────────────────────────────────

/** Worker-visible exits keep their own wording and tone. Employer denial is
 * deliberately filtered before this helper because it is private roster state. */
function exitTone(exit: ShiftUserExitType, colors: Colors) {
	switch (exit) {
		case ShiftUserExitTypes.Kicked:
			return colors.danger;
		// `left` reads neutral: nobody decided against this worker.
		default:
			return colors.textMuted;
	}
}

const ExitNotice = ({
	exit,
	exitAt,
}: {
	exit: ShiftUserExitType;
	exitAt?: string | null;
}) => {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const tone = exitTone(exit, colors);

	return (
		<View
			surface="transparent"
			style={[styles.exitNotice, { backgroundColor: tone + "1A" }]}
		>
			<Info size={15} color={tone} />
			<Text style={[styles.exitNoticeText, { color: tone }]}>
				{t(`screens.jobDetail.shiftExit.${exit}`)}
			</Text>
			{!!exitAt && (
				<Text variant="muted" style={styles.exitNoticeDate}>
					{DateServices.format({ template: "date", date: exitAt })}{" "}
					{DateServices.format({ template: "time", date: exitAt })}
				</Text>
			)}
		</View>
	);
};

// ─── Status ───────────────────────────────────────────────────────────────────

/** The same pill as the calendar's shift card: a dot and the word, tinted. */
const StatusPill = ({ tone, label }: { tone: string; label: string }) => (
	<View
		surface="transparent"
		style={[styles.statusPill, { backgroundColor: tone + "1F" }]}
	>
		<View
			surface="transparent"
			style={[styles.statusDot, { backgroundColor: tone }]}
		/>
		<Text style={[styles.statusText, { color: tone }]}>{label}</Text>
	</View>
);

// ─── Component ────────────────────────────────────────────────────────────────

const ShiftList = ({
	job,
	onApply,
	onProcessShift,
	isShiftProcessing,
	onRegisterLoadMore,
}: {
	job: JobDetailWorkerType;
	onApply: (shift?: Shift) => void;
	onProcessShift: (shiftId: string, shift?: Shift) => void;
	isShiftProcessing: (shiftId: string) => boolean;
	onRegisterLoadMore?: (fn: () => void) => void;
}) => {
	const { t, i18n } = useTranslation();
	const locale = (i18n.language === "en" ? "en" : "vi") as Language;
	const { colors } = useTheme();
	const jobStatus = job.status;
	const jobPlaces = job.places ?? [];
	const hasMultiplePlaces = jobPlaces.length > 1;
	const filterLocation = useJobSearchStore((state) => state.filters.location);

	const [selectedPlaceKeys, setSelectedPlaceKeys] = useState<string[]>([]);
	const [selectedShift, setSelectedShift] = useState<Shift | null>(null);
	const initializedJobIdRef = useRef<string | null>(null);

	useEffect(() => {
		if (initializedJobIdRef.current === job.id) return;
		if (!job.id || !hasMultiplePlaces || jobPlaces.length <= 1) return;

		initializedJobIdRef.current = job.id;

		// Only auto-select when location filter was active outside before going into job detail
		if (!filterLocation) return;

		const toRad = (v: number) => (v * Math.PI) / 180;
		const matching = jobPlaces.filter((p) => {
			if (!p.location?.latitude || !p.location?.longitude) return false;
			const lat1 = toRad(filterLocation.latitude);
			const lon1 = toRad(filterLocation.longitude);
			const lat2 = toRad(p.location.latitude);
			const lon2 = toRad(p.location.longitude);
			const dlat = lat2 - lat1;
			const dlon = lon2 - lon1;
			const a =
				Math.sin(dlat / 2) * Math.sin(dlat / 2) +
				Math.cos(lat1) *
					Math.cos(lat2) *
					Math.sin(dlon / 2) *
					Math.sin(dlon / 2);
			const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
			const dist = 6371e3 * c;
			return dist <= filterLocation.radius;
		});

		if (matching.length > 0 && matching.length < jobPlaces.length) {
			const matchingKeys = matching
				.map((p) => p.id || p.name || p.address)
				.filter((k): k is string => !!k);
			setSelectedPlaceKeys(matchingKeys);
		}
	}, [job.id, filterLocation, hasMultiplePlaces, jobPlaces]);

	// Separate API for shift list
	const shiftsQuery = useWorkerJobShifts({
		jobId: job.id,
		jobPlaceId: selectedPlaceKeys.length > 0 ? selectedPlaceKeys : undefined,
	});

	const shifts = useMemo(
		() => shiftsQuery.data?.pages.flatMap((page) => page.shifts) ?? [],
		[shiftsQuery.data],
	);

	const activeSelectedShift = useMemo(() => {
		if (!selectedShift) return null;
		return shifts.find((s) => s.id === selectedShift.id) ?? selectedShift;
	}, [selectedShift, shifts]);

	const totalShiftsCount = shiftsQuery.data?.pages[0]?.total ?? shifts.length;
	const hasMore = !!shiftsQuery.hasNextPage;
	const isLoadingMore = shiftsQuery.isFetchingNextPage;
	const isLoading = shiftsQuery.isLoading;

	const handleLoadMore = useCallback(() => {
		if (shiftsQuery.hasNextPage && !shiftsQuery.isFetchingNextPage) {
			shiftsQuery.fetchNextPage();
		}
	}, [shiftsQuery]);

	useEffect(() => {
		onRegisterLoadMore?.(handleLoadMore);
		return () => {
			onRegisterLoadMore?.(() => {});
		};
	}, [handleLoadMore, onRegisterLoadMore]);

	const sentinelRef = useRef<(ViewInstance & { node?: HTMLElement }) | null>(
		null,
	);

	useEffect(() => {
		if (Platform.OS !== "web" || !hasMore) return;
		const el = sentinelRef.current;
		const domNode =
			el instanceof HTMLElement
				? el
				: el?.node instanceof HTMLElement
					? el.node
					: null;
		if (!domNode || typeof IntersectionObserver === "undefined") return;

		const observer = new IntersectionObserver(
			(entries) => {
				if (entries[0]?.isIntersecting) {
					handleLoadMore();
				}
			},
			{ rootMargin: "600px" },
		);

		observer.observe(domNode);
		return () => observer.disconnect();
	}, [hasMore, handleLoadMore]);

	const filters = useJobSearchStore((state) => state.filters);
	const hasActiveFilter = useMemo(
		() =>
			filters.schedule ||
			filters.shifts.length > 0 ||
			filters.minimumHourlyPayment !== null ||
			filters.minimumTotalPayment !== null ||
			selectedPlaceKeys.length > 0,
		[
			filters.schedule,
			filters.shifts,
			filters.minimumHourlyPayment,
			filters.minimumTotalPayment,
			selectedPlaceKeys.length,
		],
	);

	const handleResetFilters = () => {
		useJobSearchStore.getState().onChange({
			schedule: false,
			shifts: [],
			minimumHourlyPayment: null,
			minimumTotalPayment: null,
		});
		setSelectedPlaceKeys([]);
	};

	const filteredShifts = shifts;

	const renderHeader = (count: number) => (
		<View surface="transparent" style={styles.sectionHeaderRow}>
			<Text style={[styles.sectionTitle, { color: colors.text }]}>
				{t("screens.jobDetail.availableShifts", { count })}
			</Text>
			{hasActiveFilter && (
				<TouchableOpacity
					onPress={handleResetFilters}
					style={styles.clearFilterHeaderBtn}
					activeOpacity={0.7}
				>
					<RotateCcw size={13} color={colors.primary} />
					<Text
						style={[styles.clearFilterHeaderText, { color: colors.primary }]}
					>
						{t("common.reset", { defaultValue: "Đặt lại" })}
					</Text>
				</TouchableOpacity>
			)}
		</View>
	);

	const renderFilterBar = () => (
		<ScrollView
			horizontal
			nestedScrollEnabled
			showsHorizontalScrollIndicator={false}
			style={styles.filtersScrollView}
			contentContainerStyle={styles.filtersScrollContent}
		>
			<ShiftFilter />
			<ScheduleFilter />
			<PaymentFilter />
			{hasMultiplePlaces && (
				<PlaceFilter
					places={jobPlaces}
					selectedKeys={selectedPlaceKeys}
					onChange={setSelectedPlaceKeys}
				/>
			)}
		</ScrollView>
	);

	const groupShiftsByDay = (shifts: JobDetailWorkerType["shifts"]) => {
		const grouped = new Map<string, typeof shifts>();
		shifts.forEach((shift) => {
			// The local day, not the UTC one: in Vietnam a shift starting before
			// 07:00 used to land under the day before.
			const start = new Date(shift.startTime);
			const dateKey = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`;
			const dayShifts = grouped.get(dateKey) ?? [];
			dayShifts.push(shift);
			grouped.set(dateKey, dayShifts);
		});
		// Exited shifts sink to the bottom of their day. They stay in the list —
		// they are what happened — but nothing the worker can still act on should
		// be pushed below them.
		for (const shifts of grouped.values()) {
			shifts.sort(
				(a, b) =>
					Number(!!a.exit) - Number(!!b.exit) ||
					new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
			);
		}
		return Array.from(grouped.entries()).sort((a, b) =>
			a[0].localeCompare(b[0]),
		);
	};

	/**
	 * "Hôm nay", "Ngày mai", or the weekday and date — the headings the worker
	 * already reads on their calendar. The year only when it is not this one.
	 */
	const dayLabel = (dateString: string) => {
		const date = new Date(dateString);
		const today = new Date();
		const diff = Math.round(
			(new Date(date).setHours(0, 0, 0, 0) -
				new Date(today).setHours(0, 0, 0, 0)) /
				86_400_000,
		);
		const full = capitalize(
			formatDate({
				date,
				locale,
				formatOptions: {
					weekday: "long",
					day: "numeric",
					month: "numeric",
					...(date.getFullYear() !== today.getFullYear() && {
						year: "numeric",
					}),
				},
			}),
		);
		if (diff === 0) return { title: t("screens.shiftList.today"), sub: full };
		if (diff === 1)
			return { title: t("screens.shiftList.tomorrow"), sub: full };
		if (diff === -1)
			return { title: t("screens.shiftList.yesterday"), sub: full };
		return { title: full, sub: null };
	};

	/** Upper card status pill: the worker relationship or job application state. */
	const getShiftCardStatus = (shift: Shift) => {
		if (shift.exit) return null;
		if (shift.status === ShiftUserStatusTypes.Confirmed) {
			const isPast = new Date(shift.endTime).getTime() < Date.now();
			return {
				tone: colors.primary,
				label: isPast
					? t("screens.jobDetail.completed", { defaultValue: "Đã hoàn thành" })
					: t("screens.jobDetail.confirmed", { defaultValue: "Đã xác nhận" }),
			};
		}
		if (shift.status === ShiftUserStatusTypes.Approved) {
			return {
				tone: colors.success,
				label: t("screens.jobDetail.approved", { defaultValue: "Đã duyệt" }),
			};
		}
		if (shift.status === ShiftUserStatusTypes.Pending) {
			return {
				tone: colors.warning,
				label: t("screens.jobDetail.applicationPending", {
					defaultValue: "Chờ duyệt",
				}),
			};
		}
		if (jobStatus === "pending") {
			return {
				tone: colors.warning,
				label: t("screens.jobDetail.pending", {
					defaultValue: "Chờ duyệt việc",
				}),
			};
		}
		return null;
	};

	const renderShift = (shift: Shift, isLast: boolean) => {
		const visibleExit =
			shift.exit && shift.exit !== ShiftUserExitTypes.Denied
				? shift.exit
				: null;
		const isFull =
			!!shift.numberOfWorkers &&
			shift.currentWorkerCount >= shift.numberOfWorkers;
		const isAcceptedWorker =
			!shift.exit &&
			(shift.status === ShiftUserStatusTypes.Approved ||
				shift.status === ShiftUserStatusTypes.Confirmed);
		const showFullPill = isFull && !isAcceptedWorker;
		const cardStatus = getShiftCardStatus(shift);

		return (
			<TouchableOpacity
				key={shift.id}
				activeOpacity={0.7}
				onPress={() => setSelectedShift(shift)}
				style={[
					styles.shiftItem,
					!isLast && { borderBottomWidth: 1, borderBottomColor: colors.border },
					!!visibleExit && styles.cardExited,
				]}
				accessibilityRole="button"
			>
				{!!visibleExit && (
					<ExitNotice exit={visibleExit} exitAt={shift.exitAt} />
				)}

				<View surface="transparent" style={styles.body}>
					<View surface="transparent" style={styles.mainRow}>
						<View surface="transparent" style={styles.mainLeft}>
							<View surface="transparent" style={styles.timeRow}>
								<Clock size={16} color={colors.text} />
								<Text
									style={[styles.timeText, { color: colors.text }]}
									numberOfLines={1}
								>
									{DateServices.format({
										template: "time",
										date: shift.startTime,
									})}{" "}
									-{" "}
									{DateServices.format({
										template: "time",
										date: shift.endTime,
									})}
								</Text>
							</View>

							{shift.isUrgent && (
								<View
									surface="transparent"
									style={[
										styles.urgentBadge,
										{ backgroundColor: colors.danger + "1A" },
									]}
								>
									<Zap size={11} color={colors.danger} fill={colors.danger} />
									<Text style={[styles.urgentText, { color: colors.danger }]}>
										{new Date(shift.startTime).getTime() <= Date.now()
											? t("screens.jobDetail.urgentInProgress", {
													defaultValue: "Cần gấp (Đang chạy)",
												})
											: t("screens.jobDetail.urgent", {
													defaultValue: "Cần gấp",
												})}
									</Text>
								</View>
							)}

							{(() => {
								const isGhostShift =
									!shift.place?.name &&
									!shift.place?.address &&
									!shift.jobPlaceId;
								if (!hasMultiplePlaces) return null;
								return (
									<View surface="transparent" style={styles.shiftPlaceRow}>
										{isGhostShift ? (
											<MapPinOff size={13} color={colors.warning} />
										) : (
											<MapPin size={13} color={colors.textMuted} />
										)}
										<Text
											style={[
												styles.shiftPlaceText,
												{
													color: isGhostShift
														? colors.warning
														: colors.textMuted,
												},
											]}
											numberOfLines={1}
										>
											{isGhostShift
												? t("screens.jobDetail.noPlace", {
														defaultValue: "Chưa gắn địa điểm",
													})
												: isValidPlaceName(shift.place?.name)
													? shift.place?.name
													: shift.place?.address}
										</Text>
									</View>
								);
							})()}
						</View>

						<View surface="transparent" style={styles.mainRight}>
							{cardStatus && (
								<StatusPill tone={cardStatus.tone} label={cardStatus.label} />
							)}

							<View surface="transparent" style={styles.metaRowRight}>
								<View surface="transparent" style={styles.workerCountRow}>
									<Users size={13} color={colors.textMuted} />
									<Text
										style={[
											styles.workerCountText,
											{ color: colors.textMuted },
										]}
									>
										{shift.numberOfWorkers != null
											? `${shift.currentWorkerCount ?? 0}/${shift.numberOfWorkers}`
											: (shift.currentWorkerCount ?? 0)}
									</Text>
								</View>

								{shift.paymentAmount ? (
									<View surface="transparent" style={styles.payRow}>
										<Banknote size={15} color={colors.success} />
										<Text style={[styles.pay, { color: colors.success }]}>
											{shift.maxPaymentAmount != null &&
											shift.maxPaymentAmount > shift.paymentAmount
												? `${NumberService.formatNumberToVND(shift.paymentAmount)} - ${NumberService.formatNumberToVND(shift.maxPaymentAmount)}`
												: NumberService.formatNumberToVND(shift.paymentAmount)}
										</Text>
									</View>
								) : (
									<View surface="transparent" style={styles.payRow}>
										<Banknote size={15} color={colors.textMuted} />
										<Text variant="muted" style={styles.payNegotiable}>
											{t("screens.jobDetail.payNegotiable", {
												defaultValue: "Liên hệ",
											})}
										</Text>
									</View>
								)}
							</View>
						</View>
					</View>

					{/* Structured Tags / Metadata Row */}
					{(job.requiresIdentityVerification || showFullPill) && (
						<View surface="transparent" style={styles.tagsRow}>
							{/* Identity verification requirement tag */}
							{job.requiresIdentityVerification && (
								<View
									surface="transparent"
									style={[
										styles.tag,
										{
											borderColor: colors.border,
											backgroundColor: colors.surface,
										},
									]}
								>
									<CheckCircle2 size={12} color={colors.textMuted} />
									<Text style={[styles.tagText, { color: colors.textMuted }]}>
										{t("screens.jobDetail.requiresIdVerificationShort", {
											defaultValue: "Yêu cầu CCCD",
										})}
									</Text>
								</View>
							)}

							{showFullPill && (
								<View
									surface="transparent"
									style={[
										styles.fullPill,
										{ backgroundColor: colors.warning + "1F" },
									]}
								>
									<Text
										style={[styles.fullPillText, { color: colors.warning }]}
									>
										{t("screens.jobDetail.shiftFull", {
											defaultValue: "Đã đủ người",
										})}
									</Text>
								</View>
							)}
						</View>
					)}
				</View>
			</TouchableOpacity>
		);
	};

	// A filter or place change keeps the previous list as placeholder data while
	// the new one loads; show the skeleton instead of stale shifts.
	if (isLoading || shiftsQuery.isPlaceholderData) {
		return (
			<View surface="transparent" style={styles.section}>
				{renderHeader(0)}
				{renderFilterBar()}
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

	if (shifts.length === 0) {
		return (
			<View surface="transparent" style={styles.section}>
				{renderHeader(0)}
				{renderFilterBar()}
				<View
					surface="surface"
					style={[styles.emptyCard, { borderColor: colors.border }]}
				>
					<Text variant="muted" style={styles.emptyText}>
						{t("screens.jobDetail.noShiftsForPlace", {
							defaultValue:
								"Không có ca làm việc nào phù hợp với bộ lọc đã chọn.",
						})}
					</Text>
					{hasActiveFilter && (
						<TouchableOpacity
							onPress={handleResetFilters}
							style={[
								styles.emptyResetBtn,
								{
									backgroundColor: colors.primary + "15",
									borderColor: colors.primary + "35",
								},
							]}
							activeOpacity={0.7}
						>
							<RotateCcw size={14} color={colors.primary} />
							<Text
								style={{
									color: colors.primary,
									fontSize: 13,
									fontWeight: "600",
								}}
							>
								{t("common.clearFilter", { defaultValue: "Xóa bộ lọc" })}
							</Text>
						</TouchableOpacity>
					)}
				</View>
			</View>
		);
	}

	return (
		<View surface="transparent" style={styles.section}>
			{renderHeader(totalShiftsCount)}

			{renderFilterBar()}

			{groupShiftsByDay(filteredShifts).map(([dateKey, dayShifts]) => {
				const { title, sub } = dayLabel(dateKey);
				return (
					<View surface="transparent" key={dateKey} style={styles.group}>
						<View surface="transparent" style={styles.groupHeader}>
							<Text style={[styles.groupTitle, { color: colors.text }]}>
								{title}
							</Text>
							{sub && (
								<Text variant="muted" style={styles.groupSub}>
									{sub}
								</Text>
							)}
							<Text variant="muted" style={styles.groupCount}>
								{t("screens.shiftList.shiftCount", { count: dayShifts.length })}
							</Text>
						</View>
						<View
							surface="transparent"
							style={[
								styles.dayCard,
								{
									borderColor: colors.border,
									backgroundColor: colors.background,
								},
							]}
						>
							{dayShifts.map((shift, index) =>
								renderShift(shift, index === dayShifts.length - 1),
							)}
						</View>
					</View>
				);
			})}

			{hasMore && (
				<View
					surface="transparent"
					ref={sentinelRef}
					style={styles.loadingFooter}
				>
					{isLoadingMore && (
						<ActivityIndicator size="small" color={colors.primary} />
					)}
				</View>
			)}

			<ShiftDetailModal
				visible={!!selectedShift}
				shift={activeSelectedShift}
				job={job}
				onClose={() => setSelectedShift(null)}
				onApply={onApply}
				onProcessShift={onProcessShift}
				isShiftProcessing={isShiftProcessing}
			/>
		</View>
	);
};

export default ShiftList;

const styles = StyleSheet.create({
	sectionHeaderRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginBottom: 4,
	},
	clearFilterHeaderBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		paddingVertical: 4,
		paddingHorizontal: 8,
		borderRadius: 8,
	},
	clearFilterHeaderText: {
		fontSize: 12,
		fontWeight: "600",
	},
	filtersScrollView: {
		maxHeight: 52,
		flexGrow: 0,
		marginVertical: 4,
		// Bleed past the page's 16px side padding so scrolled filters are not clipped
		marginHorizontal: -16,
	},
	filtersScrollContent: {
		flexDirection: "row",
		flexGrow: 0,
		paddingHorizontal: 16,
		alignItems: "center",
		gap: 8,
		paddingVertical: 2,
	},
	emptyResetBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		marginTop: 12,
		paddingVertical: 8,
		paddingHorizontal: 14,
		borderRadius: 10,
		borderWidth: 1,
	},
	skeletonCard: {
		flexDirection: "row",
		gap: 14,
		padding: 14,
		borderRadius: 16,
		borderWidth: 1,
	},
	skeletonTime: { width: 64, gap: 6 },
	skeletonDetails: { flex: 1, gap: 8, justifyContent: "center" },
	emptyCard: {
		padding: 24,
		borderRadius: 16,
		borderWidth: 1,
		alignItems: "center",
		justifyContent: "center",
	},
	emptyText: {
		fontSize: 14,
		textAlign: "center",
	},
	shiftPlaceRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		marginTop: 2,
	},
	shiftPlaceText: { fontSize: 12, flex: 1 },
	workerCountRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
	},
	workerCountText: { fontSize: 13, fontWeight: "500" },
	placeFilterRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingVertical: 2,
	},
	loadingFooter: {
		paddingVertical: 16,
		alignItems: "center",
		justifyContent: "center",
		minHeight: 32,
	},
	loadMoreButton: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		paddingVertical: 12,
		paddingHorizontal: 16,
		borderRadius: 14,
		borderWidth: 1,
		marginTop: 8,
	},
	loadMoreContent: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	loadMoreText: {
		fontSize: 14,
		fontWeight: "700",
	},
	loadMoreBadge: {
		paddingHorizontal: 8,
		paddingVertical: 2,
		borderRadius: 10,
	},
	loadMoreBadgeText: {
		fontSize: 12,
		fontWeight: "700",
	},
	placeFilterChip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: 999,
		borderWidth: 1,
		maxWidth: 240,
	},
	placeFilterText: { fontSize: 12, fontWeight: "600" },
	urgentBadge: {
		flexDirection: "row",
		alignItems: "center",
		alignSelf: "flex-start",
		gap: 4,
		paddingHorizontal: 7,
		paddingVertical: 2,
		borderRadius: 999,
	},
	urgentText: { fontSize: 11, fontWeight: "700" },
	section: { gap: 14 },
	sectionTitle: { fontSize: 18, fontWeight: "800", letterSpacing: -0.2 },
	group: { gap: 10 },
	groupHeader: {
		flexDirection: "row",
		alignItems: "baseline",
		gap: 8,
		marginTop: 4,
	},
	groupTitle: { fontSize: 16, fontWeight: "800" },
	groupSub: { fontSize: 13, flexShrink: 1 },
	groupCount: { fontSize: 12, marginLeft: "auto" },
	dayCard: {
		borderRadius: 16,
		borderWidth: 1,
		overflow: "hidden",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 1,
			opacity: 0.05,
			blur: 3,
		}),
	},
	shiftItem: {
		position: "relative",
	},
	// Worker-visible exits are greyed; employer denial stays visually neutral.
	cardExited: { opacity: 0.75 },
	exitNotice: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingVertical: 8,
		paddingHorizontal: 14,
	},
	exitNoticeText: { flex: 1, fontSize: 13, fontWeight: "700" },
	exitNoticeDate: { fontSize: 12 },
	body: { padding: 14, gap: 8 },
	timeRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		flexShrink: 0,
	},
	timeText: { fontSize: 15, fontWeight: "600", flexShrink: 0 },
	mainRow: {
		flexDirection: "row",
		flexWrap: "wrap",
		justifyContent: "space-between",
		alignItems: "center",
		gap: 12,
	},
	mainLeft: {
		flexGrow: 1,
		flexShrink: 0,
		minWidth: 110,
		gap: 6,
	},
	mainRight: {
		alignItems: "flex-end",
		gap: 4,
		flexShrink: 0,
		marginLeft: "auto",
	},
	metaRowRight: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
	},
	payRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
	},
	payLabel: { fontSize: 12 },
	pay: { fontSize: 15, fontWeight: "600" },
	payNegotiable: { fontSize: 13, fontStyle: "italic" },
	tagsRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		flexWrap: "wrap",
		marginTop: 2,
	},
	tag: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		paddingHorizontal: 8,
		paddingVertical: 3,
		borderRadius: 8,
		borderWidth: 1,
	},
	tagText: { fontSize: 11, fontWeight: "600" },
	metaRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		flexWrap: "wrap",
	},
	statusPill: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 8,
		paddingVertical: 3,
		borderRadius: 999,
	},
	statusDot: { width: 6, height: 6, borderRadius: 3 },
	statusText: { fontSize: 12, fontWeight: "700" },
	approvalHint: {
		width: 26,
		height: 26,
		borderRadius: 13,
		alignItems: "center",
		justifyContent: "center",
	},
	workers: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		flexShrink: 1,
	},
	workersText: { fontSize: 13, flexShrink: 1 },
	fullPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
	fullPillText: { fontSize: 11, fontWeight: "700" },
	action: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 5,
		paddingHorizontal: 14,
		height: 34,
		minWidth: 96,
		borderRadius: 999,
		borderWidth: 1,
		marginLeft: "auto",
		flexShrink: 0,
	},
	actionText: { fontSize: 13, fontWeight: "700" },
});
