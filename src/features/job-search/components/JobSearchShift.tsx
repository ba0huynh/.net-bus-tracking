import { Ionicons } from "@expo/vector-icons";
import {
	Banknote,
	CalendarOff,
	ChevronDown,
	ChevronUp,
	Clock,
	MapPin,
	MapPinOff,
	Plus,
	Users,
	Zap,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import MascotLoading from "@/components/mascot/mascot-loading";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import type { Language } from "@/i18n";
import DateServices, { formatDate } from "@/services/date.service";
import ModalUI from "../../../components/ui/modal";
import type { JobSearchType } from "../search.type";
import { useJobSearchStore } from "../search-job.store";
import { useShiftStore } from "../search-shift.store";
import type { ShiftItemData } from "../search-shift.type";

const JobSearchShiftsModal = ({
	visible,
	onClose,
	job,
}: {
	visible: boolean;
	onClose: () => void;
	job: JobSearchType;
}) => {
	const { t, i18n } = useTranslation();
	const locale = (i18n.language === "en" ? "en" : "vi") as Language;
	// "Thứ Sáu, 30/10/2026": the weekday the group's date really falls on.
	const dayHeading = (date: ShiftItemData["startTime"]) => {
		const text = formatDate({
			date,
			locale,
			formatOptions: {
				weekday: "long",
				day: "2-digit",
				month: "2-digit",
				year: "numeric",
			},
		});
		return text.charAt(0).toUpperCase() + text.slice(1);
	};
	const { colors } = useTheme();
	const filterLocation = useJobSearchStore((state) => state.filters.location);

	const shifts = useShiftStore((state) => state.cachedShifts)[job.id] || [];

	const jobPlaces = (
		Array.isArray(job.place)
			? job.place
			: (job.places ?? (job.place ? [job.place] : []))
	).filter((p) => !!p && (!!p.name?.trim() || !!p.address?.trim()));

	const distinctShiftPlacesCount = (() => {
		const placeKeys = new Set<string>();
		for (const s of shifts) {
			if (s.jobPlaceId) {
				placeKeys.add(s.jobPlaceId);
			} else if (s.place?.name?.trim() || s.place?.address?.trim()) {
				placeKeys.add(
					`${s.place.name?.trim() || ""}_${s.place.address?.trim() || ""}`,
				);
			}
		}
		return placeKeys.size;
	})();

	const hasMultiplePlaces =
		jobPlaces.length > 1 || distinctShiftPlacesCount > 1;
	const [expandedTimeGroups, setExpandedTimeGroups] = useState<
		Record<string, boolean>
	>({});

	const toggleTimeGroup = (timeKey: string) => {
		setExpandedTimeGroups((prev) => ({
			...prev,
			[timeKey]: !prev[timeKey],
		}));
	};

	const isLoading =
		useShiftStore((state) => state.isLoadingShifts)[job.id] || false;
	// 1. Process and group shifts by date, then by HH:mm - HH:mm
	const allGroupedShifts = (() => {
		const groups: Record<string, ShiftItemData[]> = {};

		for (const shift of shifts) {
			if (!shift || !shift.startTime) continue;
			const key = DateServices.format({
				template: "date",
				date: shift.startTime,
			});
			if (!groups[key]) groups[key] = [];
			groups[key].push(shift);
		}
		return Object.keys(groups)
			.sort((a, b) => {
				const [da, ma, ya] = a.split("/").map(Number);
				const [db, mb, yb] = b.split("/").map(Number);
				return (
					new Date(ya, ma - 1, da).getTime() -
					new Date(yb, mb - 1, db).getTime()
				);
			})
			.map((key) => {
				// Through toDate, never off the value itself: `parseData` only runs
				// the schema in development, so in a release build these are still
				// the strings the server sent and calling Date methods on them throws.
				const sortedShifts = groups[key]!.sort(
					(x, y) =>
						DateServices.toDate(x.startTime).getTime() -
						DateServices.toDate(y.startTime).getTime(),
				);
				const timeMap = new Map<string, ShiftItemData[]>();
				for (const s of sortedShifts) {
					const timeLabel = `${DateServices.format({
						template: "time",
						date: s.startTime,
					})} - ${DateServices.format({
						template: "time",
						date: s.endTime,
					})}`;
					const existing = timeMap.get(timeLabel);
					if (existing) {
						existing.push(s);
					} else {
						timeMap.set(timeLabel, [s]);
					}
				}
				const timeGroups = Array.from(timeMap.entries()).map(
					([timeLabel, items]) => ({
						timeKey: `${key}_${timeLabel}`,
						timeLabel,
						shifts: items,
					}),
				);
				return {
					key,
					shifts: sortedShifts,
					timeGroups,
				};
			});
	})();

	// 2. Calculate the exact index to reach 4 shifts
	const initialLimit = (() => {
		let count = 0;
		for (let i = 0; i < allGroupedShifts.length; i++) {
			count += allGroupedShifts[i].shifts.length;
			if (count >= 4) return i + 1;
		}
		return allGroupedShifts.length;
	})();

	const [renderLimit, setRenderLimit] = useState(initialLimit);

	useEffect(() => {
		if (visible) {
			useShiftStore
				.getState()
				.fetchShiftsForJob(job, filterLocation)
				.then(() => {
					setRenderLimit(initialLimit);
				});
		}
	}, [visible, job, initialLimit, filterLocation]);

	// 4. Stream remaining shifts after initial 4
	useEffect(() => {
		if (renderLimit < allGroupedShifts.length) {
			const timer = setTimeout(
				() =>
					setRenderLimit((prev) => Math.min(prev + 4, allGroupedShifts.length)),
				150,
			);
			return () => clearTimeout(timer);
		}
	}, [renderLimit, allGroupedShifts.length]);

	const streamableShifts = allGroupedShifts.slice(0, renderLimit);

	const renderPlaceLabel = (shift: ShiftItemData) => {
		if (!hasMultiplePlaces) return null;
		const hasPlace = !!(shift.place?.name || shift.place?.address);
		if (hasPlace) {
			return (
				<View surface="transparent" style={styles.shiftPlaceRow}>
					<MapPin size={12} color={colors.textMuted} />
					<Text variant="caption" numberOfLines={1} style={{ flex: 1 }}>
						{shift.place!.name || shift.place!.address}
					</Text>
				</View>
			);
		}
		return (
			<View surface="transparent" style={styles.shiftPlaceRow}>
				<MapPinOff size={12} color={colors.warning} />
				<Text
					variant="caption"
					numberOfLines={1}
					style={{ flex: 1, color: colors.warning, fontWeight: "600" }}
				>
					{t("view:jobShiftListEmployer.unassignedPlace", {
						defaultValue: "Chưa gắn địa điểm",
					})}
				</Text>
			</View>
		);
	};

	const renderShiftMeta = (shift: ShiftItemData) => {
		const hasPayment = typeof shift.paymentAmount === "number";
		const currentCount = shift.currentWorkerCount ?? 0;
		const totalWorkers = shift.numberOfWorkers;

		return (
			<View surface="transparent" style={styles.shiftMetaRight}>
				<View surface="transparent" style={styles.metaItem}>
					<Users size={13} color={colors.textMuted} />
					<Text variant="caption" style={styles.metaText}>
						{totalWorkers != null
							? `${currentCount}/${totalWorkers}`
							: currentCount}
					</Text>
				</View>
				{hasPayment && (
					<View surface="transparent" style={styles.metaItem}>
						<Banknote size={14} color={colors.success} />
						<Text
							variant="caption"
							style={[
								styles.metaText,
								{ color: colors.success, fontWeight: "600" },
							]}
						>
							{shift.maxPaymentAmount != null &&
							shift.maxPaymentAmount > shift.paymentAmount!
								? `${shift.paymentAmount!.toLocaleString()}đ - ${shift.maxPaymentAmount.toLocaleString()}đ`
								: `${shift.paymentAmount!.toLocaleString()}đ`}
						</Text>
					</View>
				)}
			</View>
		);
	};

	const isShiftActive = (shift: ShiftItemData) =>
		DateServices.toDate(
			shift.isUrgent === true ? shift.endTime : shift.startTime,
		).getTime() > Date.now();

	const renderUrgentBadge = (isUrgent: boolean) =>
		isUrgent ? (
			<View
				surface="transparent"
				style={[styles.urgentBadge, { backgroundColor: `${colors.danger}1A` }]}
			>
				<Zap size={11} color={colors.danger} fill={colors.danger} />
				<Text style={[styles.urgentText, { color: colors.danger }]}>
					{t("jobCard.urgent")}
				</Text>
			</View>
		) : null;

	return (
		<ModalUI visible={visible} onVisibleChange={onClose}>
			<View surface="transparent" style={styles.container}>
				<View surface="transparent" style={styles.modalHeader}>
					<View surface="transparent" style={styles.modalHeaderLeft}>
						<View
							surface="transparent"
							style={[
								styles.modalIcon,
								{ backgroundColor: colors.primarySubtle },
							]}
						>
							<Ionicons name="time-outline" size={20} color={colors.primary} />
						</View>
						<View surface="transparent">
							<Text
								variant="subheading"
								style={{ fontWeight: "700", fontSize: 18 }}
							>
								{t("jobShiftModal.title")}
							</Text>
							<Text variant="caption">
								{t("jobShiftModal.subtitle", { count: shifts.length })}
							</Text>
						</View>
					</View>
					<TouchableOpacity style={styles.closeButton} onPress={onClose}>
						<Ionicons name="close" size={20} color={colors.textMuted} />
					</TouchableOpacity>
				</View>

				<ScrollView
					style={styles.shiftsList}
					contentContainerStyle={styles.shiftsListContent}
				>
					{isLoading && allGroupedShifts.length === 0 ? (
						<View style={styles.loadingContainer}>
							<MascotLoading size={120} />
						</View>
					) : allGroupedShifts.length === 0 ? (
						<View surface="transparent" style={styles.emptyContainer}>
							<View
								surface="transparent"
								style={[
									styles.emptyIcon,
									{ backgroundColor: colors.primarySubtle },
								]}
							>
								<CalendarOff size={28} color={colors.primary} />
							</View>
							<Text variant="subheading" style={styles.emptyTitle}>
								{t("jobShiftModal.emptyTitle")}
							</Text>
							<Text
								variant="caption"
								style={[styles.emptyDescription, { color: colors.textMuted }]}
							>
								{t("jobShiftModal.emptyDescription")}
							</Text>
						</View>
					) : (
						streamableShifts.map(
							({ key, shifts: groupedItems, timeGroups }) => (
								<View
									surface="transparent"
									key={key}
									style={[styles.shiftGroup, { borderColor: colors.border }]}
								>
									<View
										surface="transparent"
										style={[
											styles.shiftGroupHeader,
											{
												backgroundColor: colors.primarySubtle,
												borderBottomColor: colors.primary,
											},
										]}
									>
										<Text
											style={{
												fontSize: 14,
												fontWeight: "600",
												color: colors.primary,
											}}
										>
											{groupedItems[0]
												? dayHeading(groupedItems[0].startTime)
												: key}
										</Text>
										<Text style={{ fontSize: 12, color: colors.primary }}>
											{t("jobShiftModal.shiftCount", {
												count: groupedItems.length,
											})}
										</Text>
									</View>
									{timeGroups.map((timeGroup) => {
										if (timeGroup.shifts.length === 1 || !hasMultiplePlaces) {
											return timeGroup.shifts.map((shift, idx) => {
												const isActive = isShiftActive(shift);
												return (
													<View
														key={shift.id ?? `${timeGroup.timeKey}_${idx}`}
														surface="transparent"
														style={[
															styles.shiftItem,
															{ borderBottomColor: colors.border },
															isActive
																? styles.shiftItemUpcoming
																: { backgroundColor: colors.surface },
														]}
													>
														<View
															surface="transparent"
															style={styles.shiftItemLeft}
														>
															<View
																surface="transparent"
																style={styles.timeRow}
															>
																<Clock size={14} color={colors.textMuted} />
																<Text
																	style={{ fontSize: 14, fontWeight: "500" }}
																>
																	{timeGroup.timeLabel}
																</Text>
																{renderUrgentBadge(shift.isUrgent === true)}
															</View>
															{renderPlaceLabel(shift)}
														</View>
														{renderShiftMeta(shift)}
													</View>
												);
											});
										}

										// Multiple shifts in this HH:mm - HH:mm group: prefer a shift whose place has a name first, then address
										const firstShift =
											timeGroup.shifts.find((s) => !!s.place?.name?.trim()) ??
											timeGroup.shifts.find(
												(s) => !!s.place?.address?.trim(),
											) ??
											timeGroup.shifts[0]!;
										const extraPlacesCount = timeGroup.shifts.length - 1;
										const isExpanded = !!expandedTimeGroups[timeGroup.timeKey];
										const isActive = timeGroup.shifts.some(isShiftActive);
										const hasUrgentShift = timeGroup.shifts.some(
											(s) => s.isUrgent === true,
										);
										const firstHasPlace = !!(
											firstShift.place?.name || firstShift.place?.address
										);

										return (
											<View
												key={timeGroup.timeKey}
												surface="transparent"
												style={{
													borderBottomWidth: 1,
													borderBottomColor: colors.border,
												}}
											>
												<View
													surface="transparent"
													style={[
														styles.shiftItem,
														{ borderBottomWidth: 0 },
														isActive
															? styles.shiftItemUpcoming
															: { backgroundColor: colors.surface },
													]}
												>
													<TouchableOpacity
														activeOpacity={0.7}
														onPress={() => toggleTimeGroup(timeGroup.timeKey)}
														style={styles.shiftItemContent}
													>
														<View
															surface="transparent"
															style={styles.shiftItemLeft}
														>
															<View
																surface="transparent"
																style={styles.timeRow}
															>
																<Clock size={14} color={colors.textMuted} />
																<Text
																	style={{ fontSize: 14, fontWeight: "500" }}
																>
																	{timeGroup.timeLabel}
																</Text>
																{renderUrgentBadge(hasUrgentShift)}
															</View>
															<View
																surface="transparent"
																style={styles.shiftPlaceRow}
															>
																{firstHasPlace ? (
																	<MapPin size={12} color={colors.textMuted} />
																) : (
																	<MapPinOff size={12} color={colors.warning} />
																)}
																<Text
																	variant="caption"
																	numberOfLines={1}
																	style={[
																		{ flexShrink: 1 },
																		!firstHasPlace && {
																			color: colors.warning,
																			fontWeight: "600",
																		},
																	]}
																>
																	{firstShift.place?.name ||
																		firstShift.place?.address ||
																		t(
																			"view:jobShiftListEmployer.unassignedPlace",
																			{
																				defaultValue: "Chưa gắn địa điểm",
																			},
																		)}
																</Text>
																<View
																	surface="transparent"
																	style={[
																		styles.morePlacesBadge,
																		{
																			backgroundColor: colors.primary + "18",
																			borderColor: colors.primary + "35",
																		},
																	]}
																>
																	<Plus size={10} color={colors.primary} />
																	<Text
																		style={[
																			styles.morePlacesText,
																			{ color: colors.primary },
																		]}
																	>
																		{extraPlacesCount}
																	</Text>
																	{isExpanded ? (
																		<ChevronUp
																			size={12}
																			color={colors.primary}
																		/>
																	) : (
																		<ChevronDown
																			size={12}
																			color={colors.primary}
																		/>
																	)}
																</View>
															</View>
														</View>
														{renderShiftMeta(firstShift)}
													</TouchableOpacity>
												</View>

												{isExpanded && (
													<View
														surface="transparent"
														style={[
															styles.dropdownPlacesList,
															{
																borderTopColor: colors.border,
																backgroundColor: colors.surface,
															},
														]}
													>
														{timeGroup.shifts.map((shift, idx) => {
															const hasPlace = !!(
																shift.place?.name || shift.place?.address
															);
															return (
																<View
																	key={
																		shift.id ?? `${timeGroup.timeKey}_${idx}`
																	}
																	surface="transparent"
																	style={[
																		styles.dropdownPlaceItem,
																		idx < timeGroup.shifts.length - 1 && {
																			borderBottomWidth: 1,
																			borderBottomColor: colors.border,
																		},
																	]}
																>
																	<View
																		surface="transparent"
																		style={styles.dropdownPlaceLeft}
																	>
																		{hasPlace ? (
																			<MapPin
																				size={13}
																				color={colors.primary}
																			/>
																		) : (
																			<MapPinOff
																				size={13}
																				color={colors.warning}
																			/>
																		)}
																		<View
																			surface="transparent"
																			style={{ flex: 1 }}
																		>
																			<Text
																				variant="caption"
																				numberOfLines={1}
																				style={[
																					{
																						fontSize: 13,
																						fontWeight: "500",
																						color: colors.text,
																					},
																					!hasPlace && {
																						color: colors.warning,
																						fontWeight: "600",
																					},
																				]}
																			>
																				{shift.place?.name ||
																					shift.place?.address ||
																					t(
																						"view:jobShiftListEmployer.unassignedPlace",
																						{
																							defaultValue: "Chưa gắn địa điểm",
																						},
																					)}
																			</Text>
																			{shift.place?.name &&
																			shift.place?.address ? (
																				<Text
																					variant="caption"
																					numberOfLines={1}
																					style={{ fontSize: 11 }}
																				>
																					{shift.place.address}
																				</Text>
																			) : null}
																		</View>
																	</View>
																	{renderShiftMeta(shift)}
																</View>
															);
														})}
													</View>
												)}
											</View>
										);
									})}
								</View>
							),
						)
					)}
					{isLoading && allGroupedShifts.length > 0 && (
						<ActivityIndicator
							size="small"
							color={colors.primary}
							style={{ marginVertical: 20 }}
						/>
					)}
				</ScrollView>

				<View
					surface="transparent"
					style={[styles.modalFooter, { borderTopColor: colors.border }]}
				>
					<TouchableOpacity
						style={[
							styles.modalCloseButton,
							{ backgroundColor: colors.primary },
						]}
						onPress={onClose}
					>
						<Text style={{ fontSize: 14, fontWeight: "600", color: "#ffffff" }}>
							{t("jobShiftModal.close")}
						</Text>
					</TouchableOpacity>
				</View>
			</View>
		</ModalUI>
	);
};

export default JobSearchShiftsModal;

const styles = StyleSheet.create({
	container: { padding: 24 },
	modalHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		marginBottom: 16,
	},
	modalHeaderLeft: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		flex: 1,
	},
	modalIcon: {
		width: 40,
		height: 40,
		borderRadius: 20,
		justifyContent: "center",
		alignItems: "center",
	},
	closeButton: {
		width: 32,
		height: 32,
		borderRadius: 16,
		justifyContent: "center",
		alignItems: "center",
	},
	shiftsList: { maxHeight: 400, minHeight: 200 },
	shiftsListContent: { flexGrow: 1 },
	loadingContainer: {
		height: 200,
		justifyContent: "center",
		alignItems: "center",
	},
	emptyContainer: {
		flex: 1,
		minHeight: 200,
		justifyContent: "center",
		alignItems: "center",
		paddingHorizontal: 24,
		paddingVertical: 32,
	},
	emptyIcon: {
		width: 56,
		height: 56,
		borderRadius: 28,
		justifyContent: "center",
		alignItems: "center",
		marginBottom: 12,
	},
	emptyTitle: {
		fontWeight: "700",
		textAlign: "center",
	},
	emptyDescription: {
		marginTop: 4,
		textAlign: "center",
		lineHeight: 20,
	},
	shiftGroup: {
		borderWidth: 1,
		borderRadius: 12,
		overflow: "hidden",
		marginBottom: 16,
	},
	shiftGroupHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		paddingHorizontal: 16,
		paddingVertical: 8,
		borderBottomWidth: 1,
	},
	shiftItem: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		paddingHorizontal: 16,
		paddingVertical: 12,
		borderBottomWidth: 1,
		gap: 12,
	},
	shiftItemContent: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		flex: 1,
		gap: 12,
	},
	shiftItemUpcoming: { backgroundColor: "#F0FDF4" },
	urgentBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 3,
		paddingHorizontal: 6,
		paddingVertical: 2,
		borderRadius: 999,
	},
	urgentText: {
		fontSize: 11,
		fontWeight: "700",
	},
	shiftItemLeft: { flex: 1 },
	timeRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
	},
	shiftMetaRight: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		flexShrink: 0,
	},
	metaItem: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
	},
	workerCountWrap: {
		flexDirection: "row",
		alignItems: "center",
	},
	metaText: {
		fontSize: 12,
	},
	shiftPlaceRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		marginTop: 3,
	},
	morePlacesBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 2,
		paddingHorizontal: 6,
		paddingVertical: 2,
		borderRadius: 999,
		borderWidth: 1,
		marginLeft: 4,
	},
	morePlacesText: {
		fontSize: 11,
		fontWeight: "700",
	},
	dropdownPlacesList: {
		borderTopWidth: 1,
		paddingLeft: 28,
		paddingRight: 16,
	},
	dropdownPlaceItem: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingVertical: 8,
		gap: 8,
	},
	dropdownPlaceLeft: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
	},
	modalFooter: {
		borderTopWidth: 1,
		paddingTop: 16,
		marginTop: 16,
	},
	modalCloseButton: {
		width: "100%",
		paddingVertical: 12,
		borderRadius: 12,
		alignItems: "center",
	},
});
